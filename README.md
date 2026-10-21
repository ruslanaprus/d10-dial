# D10 Dial

A personal decimal clock, inspired by the engraved detail of a paper instrument. Built with Svelte 5, TypeScript, Vite, SVG, CSS custom properties, and `vite-plugin-pwa`. Browser, phone home screen, and desktop-installed PWA share one small, static application. No backend or account is required.

## Run locally

Use Node 24 LTS and pnpm 10 (the exact package manager version is recorded in `package.json`).

```sh
pnpm install
pnpm dev
```

For installation and offline use, run the production build:

```sh
pnpm build
pnpm preview
```

Open the printed localhost URL. Under “Install app”, wait for “Your clock is cached and ready for offline use” before disconnecting. Service workers are enabled in the production build, not the development server. Hosting must use HTTPS; localhost is also supported. Nothing has been deployed.

## The draft

- Responsive SVG dial with 100 outer ticks, 10 decimal hours, conventional reference ring, three moving hands, and an optional cat medallion.
- Decimal readout, conventional 24-hour time, and real elapsed kiloseconds since midnight.
- Device timezone by default; an IANA timezone picker changes all readouts together.
- Terracotta, Botanical, and Blueprint palettes; light, dark, and system appearance.
- Smooth or stepped movement, system reduced-motion support, optional synthesized sound ticks, focus mode, and saved device preferences.
- Offline application shell, installable PWA manifest and icons, browser install prompt where available, and installation instructions elsewhere.
- Update prompt so a new version can be applied deliberately.

The dial is an original historical interpretation, not a reproduction of a specific Hanin artifact. No reference image was available in the conversation. There are no external fonts, image requests, analytics, APIs, or runtime network requirements.

## Time semantics

| Mode | Numerator | Denominator | DST behavior |
| --- | --- | --- | --- |
| Classic 24h (default) | Local hour, minute, second, millisecond expressed as milliseconds | 86,400,000 ms | Follows wall-clock gaps and repeated hours |
| Civil day | Actual elapsed milliseconds since the selected date began | Actual duration to the next local date boundary | Progresses across short and long days |
| Metric readout | Actual elapsed milliseconds since the selected date began | 1,000,000 ms per kilosecond | Reports elapsed SI time in both decimal modes |

A decimal day contains 100,000 decimal seconds. A classic decimal second is 864 ms. On a 23-hour civil day it is 828 ms; on a 25-hour day it is 900 ms. The fixed 24-hour reference ring is hidden on irregular civil days because its positions would misrepresent wall time; the separate conventional readout remains available.

`src/lib/time.ts` contains the time model independently of Svelte. Day boundaries are found by searching for the start and end of the local calendar date using the platform’s IANA timezone data. This handles missing midnights and half-hour changes as well as ordinary DST. The current day’s boundaries and timezone formatters are cached. Results depend on the device clock and the browser’s timezone database. JavaScript dates do not model leap seconds; astronomical and sidereal modes are future work. The boundary search targets modern civil dates, not an exhaustive reconstruction of every historical timezone transition.

The scheduler never increments a time counter. Each callback recomputes from `Date.now()` and schedules the next decimal boundary, conventional second, or day boundary. The digital decimal seconds therefore change only at decimal boundaries, while the conventional readout changes at SI-second boundaries. Missed callbacks catch up directly. Optional sound emits one tick for an observed decimal-second change, without replaying missed ticks.

`requestAnimationFrame` interpolates the hand positions from the latest wall-clock snapshot and the current `Date.now()`. Large clock adjustments re-anchor immediately; the boundary scheduler regularly re-anchors smaller adjustments. Hidden tabs stop both loops, and returning to the page recomputes immediately. Reduced motion disables animation frames and uses decimal-second positions. Browser scheduling may delay a paint; the displayed time is recomputed rather than assumed exact from timer cadence.

Preferences are validated and saved locally. If storage is unavailable they last for the current session. Sound needs a user gesture to unlock browser audio and may need to be toggled again after reopening the app.

## Verify

```sh
pnpm check
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
```

An existing Chrome installation can be used instead of downloading Chromium:

```sh
PLAYWRIGHT_CHANNEL=chrome pnpm test:browser
```

Unit coverage includes exact decimal boundaries, noon and midnight, re-sampling after clock changes, invalid inputs, Kyiv and New York DST, Lord Howe half-hour transitions, Kathmandu’s quarter-hour offset, São Paulo’s missing midnight, and Apia’s skipped date. Browser tests exercise preferences, timezone synchronization, mobile overflow, focus mode, reduced motion, and an offline production reload with a continuing clock.

PWA installation still needs manual checks on real iOS, Android, and desktop browsers. Automated offline checks use Chromium; native installer behavior varies by platform.

## Project layout

```text
src/App.svelte                  Page, scheduler, audio, PWA lifecycle
src/components/DecimalDial.svelte SVG dial and hand geometry
src/components/SettingsPanel.svelte Preferences
src/lib/time.ts                 Pure time calculations
src/lib/settings.ts             Validated, versioned persistence
src/app.css                     Responsive layout and theme tokens
tests/clock.spec.ts             Production browser checks
scripts/generate-icons.py       Reproducible PWA icon assets
```

The first release uses the installed PWA for desktop. A Tauri shell, astronomical/fixed SI-day modes, and sidereal time can be evaluated later. Deployment provider and project license remain undecided.
