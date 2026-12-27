import { defineConfig } from '@playwright/test';

const pages = process.env.D10_PAGES === '1';
const port = pages ? 4174 : 4173;
const baseURL = `http://127.0.0.1:${port}/${pages ? 'd10-dial/' : ''}`;

export default defineConfig({
  testDir: './tests', fullyParallel: false,
  metadata: { buildDir: pages ? 'dist-pages' : 'dist' },
  use: {
    baseURL, browserName: 'chromium',
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})
  },
  webServer: {
    command: `pnpm preview --strictPort --port ${port}${pages ? ' --mode pages' : ''}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI
  }
});
