import { defineConfig, devices } from '@playwright/test'

// CHROMIUM_PATH lets sandboxes without Playwright's browser download use a system Chromium.
const executablePath = process.env.CHROMIUM_PATH
const launchOptions = executablePath ? { executablePath, args: (process.env.CHROMIUM_ARGS ?? '').split(' ').filter(Boolean) } : {}

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://127.0.0.1:4173' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], launchOptions } },
    { name: 'mobile', use: { ...devices['Pixel 7'], launchOptions } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
