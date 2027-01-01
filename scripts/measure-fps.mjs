// Measures the built game's frame rate in each beat: npm run build && npm run fps
// Uses this computer's graphics chip at iPad Pro 11" size. It says nothing certain about a real iPad.
import { spawn } from 'node:child_process';
import { once } from 'node:events';

process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const { chromium, webkit } = await import('@playwright/test');
const PORT = 4181;
const SECONDS = 3;
const server = spawn('npx', ['--no-install', 'vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'inherit'], detached: true });
await once(server.stdout, 'data');

try {
  console.log('browser                 chapter     avg fps  slowest frame  draw calls  triangles');
  // One at a time: two scenes at once would share the graphics chip and spoil the numbers.
  // Frame rates stop at the screen's refresh rate, so the last run slows the processor to show how much room is left.
  const gpu = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
  for (const [name, type, args, slowdown] of [['chromium', chromium, gpu, 1], ['webkit', webkit, [], 1], ['chromium, CPU 4x slower', chromium, gpu, 4]]) {
    const browser = await type.launch({ args });
    const page = await browser.newPage({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2 });
    await page.goto(`http://localhost:${PORT}/?debug`);
    await page.waitForFunction(() => window.__fom?.state().ready);
    if (slowdown > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slowdown });
    for (const beat of ['night', 'catch', 'loaves', 'pentecost', 'church']) {
      await page.evaluate((id) => { window.__fom.goTo(id); window.__fom.autopilot(true); }, beat);
      await page.waitForFunction(() => window.__fom.state().ready);
      if (beat === 'church') {
        await page.getByRole('button', { name: 'Travel to Caesarea' }).click({ force: true });
        await page.waitForFunction(() => window.__fom.state().step === 'invite');
      }
      await page.waitForTimeout(1200);
      await page.evaluate(() => window.__fom.fps());
      await page.waitForTimeout(SECONDS * 1000);
      const r = await page.evaluate(() => window.__fom.fps());
      console.log(`${name.padEnd(23)} ${beat.padEnd(11)} ${r.fps.toFixed(1).padStart(7)}  ${`${r.slowestMs.toFixed(0)} ms`.padStart(13)}  ${String(r.calls).padStart(10)}  ${String(r.triangles).padStart(9)}`);
    }
    await browser.close();
  }
} finally {
  process.kill(-server.pid);
}
