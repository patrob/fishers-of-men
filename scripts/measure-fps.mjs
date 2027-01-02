// Measures the built game's frame rate in each beat: npm run build && npm run fps [-- chromium|webkit [low|medium|high]]
// Uses this computer's graphics chip, in a 1920x1080 window on a 2x display. The game itself caps how many pixels it draws.
import { spawn } from 'node:child_process';
import { once } from 'node:events';

process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const { chromium, webkit } = await import('@playwright/test');
const [browsers, qualities] = [process.argv[2]?.split(',') ?? ['chromium', 'webkit'], process.argv[3]?.split(',') ?? ['low', 'medium', 'high']];
const PORT = 4181;
const SECONDS = 2.5;
/** A busy moment in each beat. */
const STEPS = { night: 'cast', catch: 'hear', loaves: 'serve', pentecost: 'speak', church: 'invite', prison: 'sneak', nets: 'mend', mountain: 'cloud', tomb: 'race', gate: 'tell', ephesus: 'invite' };
const server = spawn('npx', ['--no-install', 'vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'inherit'], detached: true });
await once(server.stdout, 'data');

try {
  console.log('browser   quality  chapter     avg fps  slowest frame  draw calls  triangles  pixels');
  // One at a time: two scenes at once would share the graphics chip and spoil the numbers.
  for (const name of browsers) {
    const browser = await (name === 'webkit' ? webkit.launch() : chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }));
    for (const quality of qualities) {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
      await page.goto(`http://localhost:${PORT}/?debug&quality=${quality}`);
      await page.waitForFunction(() => window.__fom?.state().ready);
      for (const [beat, step] of Object.entries(STEPS)) {
        await page.evaluate((id) => { window.__fom.goTo(id); window.__fom.autopilot(true); }, beat);
        await page.waitForFunction(() => window.__fom.state().ready);
        await page.evaluate((id) => window.__fom.skipTo(id), step);
        await page.waitForTimeout(1800);
        await page.evaluate(() => window.__fom.fps());
        await page.waitForTimeout(SECONDS * 1000);
        const r = await page.evaluate(() => window.__fom.fps());
        console.log(`${name.padEnd(9)} ${quality.padEnd(8)} ${beat.padEnd(11)} ${r.fps.toFixed(1).padStart(7)}  ${`${r.slowestMs.toFixed(0)} ms`.padStart(13)}  ${String(r.calls).padStart(10)}  ${String(r.triangles).padStart(9)}  ${r.pixels}`);
      }
      await page.close();
    }
    await browser.close();
  }
} finally {
  process.kill(-server.pid);
}
