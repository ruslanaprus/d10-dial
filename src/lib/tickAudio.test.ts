import { afterEach, expect, it, vi } from 'vitest';
import { TickAudio } from './tickAudio';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function enableSound() {
  const context = {
    state: 'suspended',
    resume: vi.fn(async () => { context.state = 'running'; }),
    suspend: vi.fn(async () => { context.state = 'suspended'; }),
    close: vi.fn(async () => { context.state = 'closed'; })
  };
  vi.stubGlobal('AudioContext', class {
    constructor() { return context; }
  });
  const audio = new TickAudio();
  await audio.unlock();
  return { audio, context };
}

it.each(['resume', 'suspend'] as const)('honours the latest visibility when %s finishes late', async operation => {
  const { audio, context } = await enableSound();
  const initiallyVisible = operation === 'suspend';
  await audio.setActive(initiallyVisible);
  vi.useFakeTimers();
  context[operation].mockImplementationOnce(async () => {
    await new Promise(resolve => setTimeout(resolve, 100));
    context.state = operation === 'resume' ? 'running' : 'suspended';
  });

  const delayed = audio.setActive(!initiallyVisible);
  await audio.setActive(initiallyVisible);
  await vi.runAllTimersAsync();
  await delayed;
  expect(context.state).toBe(initiallyVisible ? 'running' : 'suspended');
});

it('closes the audio device if suspension fails', async () => {
  const { audio, context } = await enableSound();
  context.suspend.mockRejectedValueOnce(new Error('Cannot suspend'));
  await audio.setActive(false);
  expect(context.state).toBe('closed');
});

it('retries a blocked automatic resume on the next gesture', async () => {
  const { audio, context } = await enableSound();
  await audio.setActive(false);
  context.resume.mockRejectedValueOnce(new Error('Gesture required'));
  await audio.setActive(true);
  expect(context.state).toBe('suspended');
  await audio.unlock();
  expect(context.state).toBe('running');
});

it('drops the confirmation tick if the page leaves and returns while enabling sound', async () => {
  const { audio } = await enableSound();
  const tick = vi.spyOn(audio, 'tick').mockImplementation(() => {});
  await audio.setActive(false);
  const enabling = audio.unlock(true);
  const hiding = audio.setActive(false);
  const showing = audio.setActive(true);
  await Promise.all([enabling, hiding, showing]);
  expect(tick).not.toHaveBeenCalled();
});
