import { expect, type Page } from '@playwright/test';
import type { fomHook } from '../../src/game/debug';

export type Snapshot = ReturnType<typeof fomHook.state>;
export const state = (page: Page): Promise<Snapshot> => page.evaluate(() => window.__fom!.state());

/** A card ignores presses for a moment. After this, one press must be enough. */
export const settled = (page: Page) => expect.poll(async () => (await state(page)).held, { timeout: 20_000, intervals: [30] }).toBe(false);

/** Opens the game and collects anything that would mean a broken or chatty page. */
export async function open(page: Page, query = ''): Promise<{ errors: string[]; strangers: string[] }> {
  const errors: string[] = [];
  const strangers: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('[fom]')) errors.push(m.text());
  });
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.protocol.startsWith('http') && url.hostname !== 'localhost') strangers.push(r.url());
  });
  await page.goto(`/?debug${query}`);
  await page.waitForFunction(() => window.__fom?.state().ready);
  return { errors, strangers };
}

/**
 * Plays until the chapter is finished. The autopilot pushes the same stick a player pushes (real
 * walking, real collisions); every button, verse and map press here is a real click.
 */
export async function playChapter(page: Page): Promise<void> {
  const press = async (name: string) => {
    const button = page.getByRole('button', { name, exact: true });
    // `force` because the button pulses, which Playwright would otherwise wait out. It may also vanish as a step ends.
    const options = { force: true, timeout: 1500 };
    await button.click(options).catch((e: Error) => console.warn(`[e2e] PRESS ${e.name}: ${name} went away`));
  };
  await page.evaluate(() => window.__fom!.autopilot(true));
  await expect(async () => {
    const s = await state(page);
    if (s.phase === 'verse' || s.phase === 'note') await press('Continue');
    else if (s.kind === 'map') {
      const city = page.getByRole('button', { name: /^Travel to / });
      if (await city.isVisible()) await press((await city.getAttribute('aria-label'))!);
    }
    else if (s.phase === 'play' && (s.kind === 'tap' || (s.near !== null && !s.acting))) await press('Act');
    expect((await state(page)).phase).toBe('beatDone');
  }).toPass({ intervals: [70], timeout: 200_000 });
}
