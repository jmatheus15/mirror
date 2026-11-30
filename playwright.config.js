// Testes de ponta a ponta (ADR 0025): servidor real, banco em memória, Chromium.
import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;

export default defineConfig({
  testDir: 'e2e',
  workers: 1, // um servidor e um banco compartilhados; cada teste cria a própria conta
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'list' : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
  },
  webServer: {
    command: 'node backend/src/server.js',
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    env: { ...process.env, PORT: String(PORT), DB_FILE: ':memory:', AUTH_RATE_LIMIT: '1000' },
  },
});
