# D10 Dial beta

The first beta is `0.1.0-beta.1`. It is a static web app that can be installed from a browser. The build version appears at the bottom of **Clock settings**.

## Local verification

On 27 December 2026, the beta passed 56 unit tests and the extracted ZIP passed all 26 browser tests in each of Chrome, Firefox and WebKit on macOS. A clean installation passed the same suite with Playwright's Chromium, Firefox and WebKit. Both pnpm audits reported zero known advisories.

The layout checks covered 2,520 combinations of designs, arrangements, displays and viewport sizes. An automated accessibility check reported no violations in 62 views. Screen reader testing, physical devices and the final HTTPS address still need verification.

## Prepare a build

Use Node 24, pnpm 10 and Python 3. Packaging uses only Python's standard library.

```sh
pnpm install --frozen-lockfile
pnpm audit
pnpm exec playwright install chromium
pnpm package:release
```

With Chrome already installed on macOS or Linux, you can skip the Chromium download and run `PLAYWRIGHT_CHANNEL=chrome pnpm package:release`. The command runs the checks, unit tests, production build and browser tests before writing a ZIP and its SHA-256 file under `release/`. It does not publish anything.

For a cross-browser pass on that build, run the following without setting `PLAYWRIGHT_CHANNEL`.

```sh
pnpm exec playwright install chromium firefox webkit
pnpm test:browser --browser=all
```

Workbox Build 7.4.1 uses `globSync` to find the files to cache. The pnpm override pins `glob` 15.0.16 for this build step only, outside Workbox's declared range. Revisit it when updating Workbox. Check the generated cache, offline reload and update flow whenever the matcher changes.

## Host the beta

1. Verify the checksum in the release directory with `shasum -a 256 -c d10-dial-0.1.0-beta.1.zip.sha256`.
2. Use a dedicated HTTPS origin. The manifest, service worker and assets use root paths. A project subdirectory needs a separate build configuration.
3. Publish every file from the ZIP, including `third-party-notices.txt`, which the offline cache expects. Keep `index.html`, `sw.js` and `manifest.webmanifest` at the root. Serve scripts as `text/javascript` and the manifest as `application/manifest+json`. Keep the ZIP, source tree and development server private.
4. Revalidate `index.html`, `sw.js`, the manifest and unversioned icons on each request. Files with content hashes in `assets/` can be cached long term. Switch the whole build together and keep the previous ZIP for rollback.

## Check the hosted build

- On an iPhone or iPad in Safari and an Android phone in Chrome, load the clock online, install it, then close and reopen it in airplane mode. Check the version, all ten designs and their artwork.
- Choose Split Flap, Tokyo and **Both**. Use **Try hour change**, rotate the phone and confirm the clock returns to Tokyo time. Change another preference in a second tab and reload both.
- Turn on **Sound ticks**, switch apps, lock the screen and return. Check the current time, audio recovery and battery use on the physical device. After a fresh launch, tap once to unlock audio.
- On an upgrade, check that **Update app** and the hour-change preview are both reachable. Dismiss the notice, update from settings, then reopen offline and check the saved design and time zone. If the previous build shows no notice, reload it once more while online.
- Check the display controls with the keyboard, reduced motion and the device's contrast settings. Turn off **Focus shortcut** and confirm that the focus button and Escape still work.

To report a problem, include the build version, device, browser, design, layout, time zone, steps and expected result. For a time discrepancy, include the local date and time and the selected timekeeping mode.

## Roll back

Restore the complete previous build at the same origin. Reopen the app online, accept its update and verify the version and offline reload. The beta reads the original preference snapshot and stores later edits in separate keys. An older build may show the choices saved before the upgrade.
