import { expect, test, type Page } from '@playwright/test';
import { CAESAREA } from '../../src/data/towns';
import { open, state } from './play';

const enter = async (page: Page, beat: 'church' | 'prison', step: string) => {
  const seen = await open(page);
  await page.evaluate(([b]) => window.__fom!.goTo(b!), [beat] as const);
  await expect.poll(async () => (await state(page)).ready, { timeout: 15_000 }).toBe(true);
  await page.evaluate((id) => window.__fom!.skipTo(id), step);
  return seen;
};
/** Turns the camera toward a spot, so that "forward" goes there. */
const face = (page: Page, x: number, z: number) => page.evaluate(([gx, gz]) => {
  const s = window.__fom!.state();
  window.__fom!.look(Math.atan2(s.x - gx!, s.z - gz!));
}, [x, z]);

test('Peter climbs the harbour tower by hand, and the dove fills in the map', async ({ page }) => {
  const seen = await enter(page, 'church', 'lookout');
  const { tower } = CAESAREA;
  await page.keyboard.press('KeyM');
  await expect(page.getByRole('img', { name: 'Caesarea, mostly unexplored' })).toBeVisible();
  await page.keyboard.press('KeyM');

  await face(page, tower.x, tower.z);
  await page.keyboard.down('KeyW');
  await expect.poll(async () => { const s = await state(page); return Math.max(Math.abs(s.x - tower.x), Math.abs(s.z - tower.z)); }, { timeout: 15_000, intervals: [40] }).toBeLessThan(tower.w / 2 + 0.6);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).move, { intervals: [30] }).toBe('climb');
  await expect.poll(async () => (await state(page)).near, { timeout: 20_000, intervals: [40] }).toBe(0);
  await page.keyboard.up('KeyW');
  expect((await state(page)).y).toBeGreaterThan(tower.h - 0.5);

  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).step, { timeout: 15_000 }).toBe('invite');
  await page.keyboard.press('KeyM');
  await expect(page.getByRole('img', { name: 'Caesarea', exact: true })).toBeVisible();
  expect(seen.errors).toEqual([]);
});

test('a patrol that sees Peter sends him back to the start of the walk', async ({ page }) => {
  const seen = await enter(page, 'prison', 'sneak');
  const from = await state(page);
  // Out through the open gate, and straight into the patrolled street.
  await face(page, -35, -5.2);
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await state(page)).x, { timeout: 10_000, intervals: [40] }).toBeGreaterThan(-35.6);
  await page.keyboard.up('KeyW');
  await expect.poll(async () => (await state(page)).caught, { timeout: 40_000 }).toBe(1);
  await expect.poll(async () => { const s = await state(page); return Math.hypot(s.x - from.x, s.z - from.z); }).toBeLessThan(0.6);
  expect(await state(page)).toMatchObject({ step: 'sneak', phase: 'play' });
  expect(seen.errors).toEqual([]);
});

test('picture quality can be changed, and is remembered', async ({ page }) => {
  const seen = await open(page);
  const button = page.getByRole('button', { name: /Picture quality/ });
  const first = (await button.getAttribute('aria-label'))!;
  for (let i = 0; i < 3; i++) {
    await button.click();
    await page.waitForTimeout(700);
    expect((await page.locator('canvas').screenshot()).byteLength).toBeGreaterThan(60_000);
  }
  await expect(button).toHaveAttribute('aria-label', first);
  await button.click();
  const chosen = (await button.getAttribute('aria-label'))!;
  await page.reload();
  await expect(button).toHaveAttribute('aria-label', chosen);
  expect(chosen).not.toBe(first);
  expect(seen.errors).toEqual([]);
});

test('the mission log lists what to do', async ({ page }) => {
  await enter(page, 'church', 'invite');
  await page.getByRole('button', { name: 'Mission log' }).click();
  const log = page.getByRole('dialog', { name: 'Mission log' });
  await expect(log.getByText('Invite five neighbours')).toBeVisible();
  await page.getByRole('button', { name: 'Mission log' }).click();
  await expect(log).toBeHidden();
});

test('the map keys cannot strand Peter on the travel card', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__fom!.goTo('church'));
  await expect.poll(async () => (await state(page)).ready, { timeout: 15_000 }).toBe(true);
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyJ');
  await expect(page.getByRole('button', { name: 'Town map' })).toBeHidden();
  await page.getByRole('button', { name: 'Travel to Caesarea' }).click({ force: true });
  await expect.poll(async () => (await state(page)).step, { timeout: 15_000 }).toBe('lookout');
});

test('Peter stays put when the picture quality changes or the sky does', async ({ page }) => {
  const seen = await enter(page, 'church', 'invite');
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await state(page)).z, { timeout: 10_000, intervals: [30] }).toBeLessThan(7);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(400);
  const before = await state(page);
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: /Picture quality/ }).click();
    await page.waitForTimeout(900);
    const now = await state(page);
    expect(Math.hypot(now.x - before.x, now.z - before.z)).toBeLessThan(0.5);
    expect(now.y).toBeLessThan(0.5);
  }

  // Rowing: dawn brings a sky that has not been downloaded yet.
  await page.evaluate(() => window.__fom!.goTo('night'));
  await expect.poll(async () => (await state(page)).ready, { timeout: 15_000 }).toBe(true);
  await page.keyboard.down('KeyA');
  await expect.poll(async () => (await state(page)).x, { timeout: 10_000, intervals: [30] }).toBeLessThan(-4);
  await page.keyboard.up('KeyA');
  await page.evaluate(() => window.__fom!.skipTo('dawn'));
  await page.waitForTimeout(2500);
  expect((await state(page)).x).toBeLessThan(-4);
  expect(seen.errors).toEqual([]);
});

test('nobody is caught while the map is open', async ({ page }) => {
  await enter(page, 'prison', 'sneak');
  await face(page, -35, -5.2);
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await state(page)).x, { timeout: 10_000, intervals: [30] }).toBeGreaterThan(-35.6);
  await page.keyboard.up('KeyW');
  await page.keyboard.press('KeyM');
  await expect(page.getByRole('dialog', { name: 'Town map' })).toBeVisible();
  // Long enough for a whole patrol to have come by.
  await page.waitForTimeout(20_000);
  expect((await state(page)).caught).toBe(0);
});
