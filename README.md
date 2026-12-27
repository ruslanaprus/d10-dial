# D10 Dial

A personal decimal clock with ten interchangeable designs and four layouts. Built with Svelte 5, TypeScript, Vite, SVG, CSS custom properties, and `vite-plugin-pwa`. Browser, phone home screen, and desktop-installed PWA share one small, static application. No backend or account is required.

## Run locally

Use Node 24 LTS and pnpm 10 (the exact package manager version is recorded in `package.json`).

```sh
pnpm install
pnpm dev
```

For installation and offline use, run the production build.

```sh
pnpm build
pnpm preview
```

Open the printed localhost URL. Select **Clock settings → Install app** for installation options. The production build caches all ten designs and their artwork on first load. Service workers require HTTPS or localhost and are disabled on the development server.

## Using D10

Choose the design name beside **D10** to open the selector. Paper Dial is the default. On wide screens you can switch directly between **Design**, **Layout** and **Clock settings** while previewing the clock. On a phone, choosing a design closes the drawer.

| Design | Default layout | Default display |
| --- | --- | --- |
| Paper Dial | Clock left | Both |
| Hundred Dots | Day dots | Both |
| Blueprint | Centred | Both |
| Split Flap | Centred | Digital |
| Orbit | Clock left | Both |
| Deco | Clock left | Both |
| Sunroom | Clock left | Both |
| Bauhaus | Clock left | Both |
| Plum Blossom | Clock right | Both |
| Terminal | Clock right | Both |

- **Dial**, **Both** and **Digital** set the clock display independently of the layout.
- **Layout** changes the arrangement, inner 24-hour ring and cat. Left and right stack in opposite orders on a phone. Each dot in Day dots represents 1% of the day.
- **Keep layout and view** keeps the current arrangement and display when changing designs. **Reset design** restores the selected preset, cat and inner ring while keeping the chosen time zone.
- **Try hour change** on Split Flap plays six decimal ticks from 6:99:98 in London, then returns to live time. Only changed cards turn. The frame and cat stay still. Stepped mode and system reduced motion both disable the animation.
- Select the city to change the time zone for the date, dial and readouts. D10 follows the device time zone by default.
- **Clock settings** contains timekeeping, motion, sound, the cat, secondary readouts and installation. Paper Dial also has three palettes and light, dark or automatic appearance. The other designs use their own colours.
- Press **F** for focus mode. **Escape** closes a dialog, stops a preview or exits focus mode.

All artwork is local. There are no external fonts, analytics or runtime API dependencies.

## Time semantics

| Mode | Numerator | Denominator | DST behavior |
| --- | --- | --- | --- |
| Classic 24h (default) | Local hour, minute, second, millisecond expressed as milliseconds | 86,400,000 ms | Follows wall-clock gaps and repeated hours |
| Civil day | Actual elapsed milliseconds since the selected date began | Actual duration to the next local date boundary | Progresses across short and long days |
| Metric readout | Actual elapsed milliseconds since the selected date began | 1,000,000 ms per kilosecond | Reports elapsed SI time in both decimal modes |

A decimal day contains 100,000 decimal seconds. A classic decimal second is 864 ms. On 23- and 25-hour civil days it lasts 828 ms and 900 ms respectively. The fixed 24-hour reference ring is hidden on irregular civil days because its positions would misrepresent wall time. The separate conventional readout remains available.

`src/lib/time.ts` contains the time model independently of Svelte. Day boundaries are found by searching for the start and end of the local calendar date using the platform’s IANA timezone data. This handles missing midnights and half-hour changes as well as ordinary DST. The current day’s boundaries, date label and active timezone formatter are cached. Results depend on the device clock and the browser’s timezone database. JavaScript dates omit leap seconds. The boundary search targets modern civil dates.

The scheduler never increments a time counter. Each callback recomputes from `Date.now()` and schedules the next decimal boundary, conventional second, or day boundary. The decimal readout changes at decimal boundaries. The conventional and metric readouts show completed SI seconds. Missed callbacks catch up directly. Optional sound emits one tick for an observed decimal-second change, without replaying missed ticks.

The Web Animations API rotates the three hands between clock updates. Each update checks the animations against wall time and corrects drift over 32 ms. Reduced motion and stepped mode set the hands directly at decimal-second boundaries. A delayed paint catches up at the next clock update.

When the browser hides or freezes the page, D10 stops its timer, cancels hand and card animations, ends any hour-change preview and suspends audio. Once visible again, the clock goes straight to the current time without replaying missed ticks or flips. It keeps running when visible alongside another window.

Preferences are validated and saved locally. If storage is unavailable they last for the current session. With **Sound ticks** enabled, the first tap, click or keypress after reopening the app unlocks browser audio. Muting or resetting preferences suspends audio immediately.

## Verify

```sh
pnpm check
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
```

To use an existing Chrome installation, run the following command.

```sh
PLAYWRIGHT_CHANNEL=chrome pnpm test:browser
```

Unit coverage includes exact decimal boundaries, noon and midnight, re-sampling after clock changes, invalid inputs, Kyiv and New York DST, Lord Howe half-hour transitions, Kathmandu’s quarter-hour offset, São Paulo’s missing midnight, Apia’s skipped date and delayed audio operations. Browser tests cover time zone changes, design selection, offline artwork, preferences, the hand pivot, split-flap rollover, background suspension, sound recovery, focus mode, reduced motion and small screens. The tests use the production build in Chromium. Native installation prompts still require device testing.

## Project layout

```text
src/App.svelte                      Page, scheduler, visibility and PWA lifecycle
src/components/ClockScene.svelte    Layouts, readouts and day progress
src/components/DecimalDial.svelte   SVG dial and hand geometry
src/components/FlapDigit.svelte     One split-flap card
src/components/Cat.svelte           Companion artwork
src/components/SettingsPanel.svelte Design, layout and clock controls
src/assets/                         Companions and design thumbnails
src/lib/designs.ts                  Design presets, layouts and displays
src/lib/time.ts                     Time calculations
src/lib/tickAudio.ts                Tick sound and audio suspension
src/lib/settings.ts                 Validated, versioned persistence
src/styles/                         Layout, themes and animation
tests/                              Production browser checks
scripts/generate-icons.py           Reproducible PWA icon assets
```

The first release uses the installed PWA for desktop. A Tauri shell, astronomical/fixed SI-day modes, and sidereal time can be evaluated later. Deployment provider and project license remain undecided.
