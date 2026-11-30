import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  webServer: { command: 'node sut/server.mjs', url: 'http://127.0.0.1:4010/tasks', reuseExistingServer: !process.env.CI, timeout: 15_000 },
  use: { baseURL: 'https://gabrielpenha.vercel.app', trace: 'on-first-retry', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] }, testIgnore: /tasks-api/ }, // a API local é compartilhada; roda só no projeto desktop
  ],
});
