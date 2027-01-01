import { defineConfig, devices } from '@playwright/test';

const PORT = 4179;
const gpu = { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] };
const launchOptions = process.platform === 'darwin' ? gpu : {};

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 180_000,
  // Each worker renders a live 3D scene, so more workers would starve each other of frames.
  workers: 6,
  fullyParallel: true,
  forbidOnly: true,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: { command: `npx --no-install vite preview --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: false },
  projects: [
    { name: 'chromium', use: { viewport: { width: 1280, height: 800 }, launchOptions } },
    { name: 'webkit', use: { browserName: 'webkit', viewport: { width: 1280, height: 800 } } },
    { name: 'ipad', use: { ...devices['iPad Pro 11 landscape'] } },
  ],
});
