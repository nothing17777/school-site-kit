import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  globalSetup: './tests/browser/site.ts',
  fullyParallel: true,
  workers: 3, // kept small so it is polite on a shared or modest computer
  reporter: 'list',
  use: {
    // The sub-folder imitates a GitHub Pages project address.
    baseURL: 'http://127.0.0.1:4199/school-site-kit/',
    serviceWorkers: 'block',
  },
});
