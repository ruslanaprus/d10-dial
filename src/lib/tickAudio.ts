/** Keep a single audio context, created only by a user gesture. */
export class TickAudio {
  private context?: AudioContext;
  private tone?: OscillatorNode;
  private active = false;
  private request = 0;

  setActive(active: boolean) {
    if (this.active === active) return;
    this.active = active;
    if (!active) {
      // Discard any unfinished tick so it cannot play when the clock returns.
      this.tone?.disconnect();
      this.tone = undefined;
    }
    if (this.context) return this.sync(this.context);
  }

  async unlock(feedback = false) {
    if (this.active && this.context?.state === 'running') return;
    this.active = true;
    if (!this.context || this.context.state === 'closed') this.context = new AudioContext();
    await this.sync(this.context, feedback ? 'enable' : 'gesture');
  }

  private async sync(context: AudioContext, reason: 'automatic' | 'enable' | 'gesture' = 'automatic') {
    const request = ++this.request;
    const active = this.active;
    try {
      if (active) await context.resume();
      else await context.suspend();
    } catch (error) {
      if (context !== this.context || request !== this.request) return;
      // Close on failed suspension. A blocked automatic resume can retry on a gesture.
      if (!active) this.close();
      else if (reason !== 'automatic') throw error;
      return;
    }

    if (context !== this.context) return;
    // A slow suspend or resume can finish after a newer visibility change.
    const running = context.state === 'running';
    if (active !== this.active && running !== this.active) {
      void this.sync(context);
    } else if (reason === 'enable' && request === this.request) {
      this.tick();
    }
  }

  tick() {
    const context = this.context;
    if (!this.active || context?.state !== 'running') return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.frequency.value = 1100;
    gain.gain.setValueAtTime(.022, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + .025);
    oscillator.start();
    oscillator.stop(now + .03);
    this.tone = oscillator;
  }

  close() {
    const context = this.context;
    this.active = false;
    this.context = undefined;
    this.tone = undefined;
    if (context && context.state !== 'closed') void context.close().catch(() => {});
  }
}
