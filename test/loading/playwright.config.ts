import { defineConfig } from '@playwright/test';
import { DESKTOP_AND_PHONE, LAUNCH_ARGS, ON_A_PHONE_TOO, SCREENS } from '../browser/screens.ts';
import { ORIGIN_ENV } from '../browser/globalSetup.ts';

export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/loading',
  fullyParallel: true,
  // At 8 on CI the first screenshot often takes over 30 s; at 4, rarely.
  workers: process.env.CI ? 4 : 8,
  // Every data file crosses a throttled connection once a case lets it through.
  timeout: 180_000,
  expect: { timeout: 60_000 },
  globalSetup: '../browser/globalSetup.ts',
  reporter: [['list'], ['../browser/stopOnRefusal.ts']],
  use: {
    baseURL: process.env[ORIGIN_ENV],
    launchOptions: { args: LAUNCH_ARGS },
  },
  // What loads when does not depend on the screen, so a phone runs only the tests tagged for it.
  projects: SCREENS.filter((s) => DESKTOP_AND_PHONE.includes(s.name)).map((s) => ({
    name: s.name,
    use: s.use,
    grep: s.name === 'phone' ? new RegExp(ON_A_PHONE_TOO) : undefined,
  })),
});
