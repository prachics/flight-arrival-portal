import { defineConfig, devices } from '@playwright/test';

const CI = !!process.env['CI'];

// Browser tests against the e2e build: Firebase Auth Emulator for sign-in (demo project, no Java
// needed) and a same-origin placeholder for submissions, answered by the tests. See e2e/fixtures.ts.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: 0, // deterministic tests: a failure is a real failure, kept with its trace
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: 'http://localhost:4300',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: /(mobile|mock)\.spec\.ts/,
    },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ },
    // The uat mock (`?mock=` scenarios) on the Auth Emulator: the build reviewers test failures with.
    {
      name: 'mock',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4301' },
      testMatch: /mock\.spec\.ts/,
    },
  ],
  webServer: [
    {
      command: 'npx firebase emulators:start --only auth --project demo-flight-e2e',
      url: 'http://127.0.0.1:9099',
      reuseExistingServer: !CI,
      timeout: 60_000,
    },
    {
      command: 'npx ng serve --configuration e2e --port 4300',
      url: 'http://localhost:4300',
      reuseExistingServer: !CI,
      timeout: 180_000,
    },
    {
      command: 'npx ng serve --configuration e2e-mock --port 4301',
      url: 'http://localhost:4301',
      reuseExistingServer: !CI,
      timeout: 180_000,
    },
  ],
});
