// Things a player would see go wrong in a scene, each of which once did.
import { expect, test, type Page } from '@playwright/test';
import type { BeatId } from '../../src/data/beats';
import { open, settled, state } from './play';

const enter = async (page: Page, beat: BeatId, step?: string) => {
  await page.evaluate((id) => window.__fom!.goTo(id), beat);
  await expect.poll(async () => (await state(page)).ready, { timeout: 15_000 }).toBe(true);
  if (step) await page.evaluate((id) => window.__fom!.skipTo(id), step);
};
const phase = (page: Page, wanted: string) => expect.poll(async () => (await state(page)).phase, { timeout: 60_000, intervals: [30] }).toBe(wanted);
/** Reads the card for long enough, then goes on. */
const dismiss = async (page: Page) => {
  await settled(page);
  await page.keyboard.press('Space');
};
/** Peter has a body of his own, so he can be found in any scene. */
const peter = (page: Page) => page.evaluate(() => window.__fom!.people().filter((a) => a.body === 'peter').map(({ x, z }) => ({ x, z })));

// `busy` is how long every frame is held up, in milliseconds: a slow computer takes big steps.
for (const [beat, where, busy] of [['nets', 'on the beach', 0], ['mountain', 'on the trail', 0], ['nets', 'on a slow computer', 60], ['nets', 'on a very slow computer', 100]] as const) {
  test(`John cannot walk through Jesus ${where}`, async ({ page }) => {
    await open(page, '&quality=low');
    await enter(page, beat);
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyW');
    const closest = await page.evaluate((hold) => new Promise<number>((resolve) => {
      let nearest = Infinity;
      const until = performance.now() + 9000;
      const look = () => {
        const fom = window.__fom!;
        const him = fom.people().find((a) => a.body === 'jesus')!;
        const me = fom.state();
        fom.look(Math.atan2(me.x - him.x, me.z - him.z));
        nearest = Math.min(nearest, Math.hypot(me.x - him.x, me.z - him.z));
        const free = performance.now() + hold;
        while (performance.now() < free);
        if (performance.now() < until) requestAnimationFrame(look);
        else resolve(nearest);
      };
      look();
    }), busy);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ShiftLeft');
    expect(closest).toBeLessThan(1.5);
    expect(closest).toBeGreaterThan(0.5);
  });
}

test('a runner on a very slow computer cannot end up inside the mountain', async ({ page }) => {
  await open(page, '&quality=low');
  await enter(page, 'mountain');
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  // Slantwise at the corner where the cliff and the trail meet, ten frames a second.
  const { inside, leap } = await page.evaluate(() => new Promise<{ inside: number; leap: number }>((resolve) => {
    let [count, most, was] = [0, 0, window.__fom!.state()];
    const until = performance.now() + 9000;
    const look = () => {
      const now = window.__fom!.state();
      const { x, y, z } = now;
      most = Math.max(most, Math.hypot(x - was.x, z - was.z));
      was = now;
      window.__fom!.look(Math.atan2(x - 13, z - 8));
      // Behind the first cliff the ground is 2.8 m up.
      if (z < 10.5 && y < 2) count += 1;
      const free = performance.now() + 100;
      while (performance.now() < free);
      if (performance.now() < until) requestAnimationFrame(look);
      else resolve({ inside: count, leap: most });
    };
    look();
  }));
  expect(inside).toBe(0);
  // Touching Jesus at the top of the trail once threw him thirty metres.
  expect(leap).toBeLessThan(2);
});

test('Peter stays in the picture until his verse at the gate is read', async ({ page }) => {
  await open(page, '&quality=low');
  await enter(page, 'gate');
  await page.evaluate(() => window.__fom!.autopilot(true));
  await phase(page, 'verse');
  await page.waitForTimeout(1500);
  const [him] = await peter(page);
  expect(Math.hypot(him!.x + 7, him!.z - 8.6)).toBeLessThan(0.5);
  await settled(page);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await peter(page))[0]!.z, { timeout: 15_000 }).toBeLessThan(-5);
});

test('Moses and Elijah are there until the voice has been heard', async ({ page }) => {
  await open(page, '&quality=low');
  await enter(page, 'mountain', 'cloud');
  await phase(page, 'verse');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__fom!.sees('moses'))).toBe(true);
  await dismiss(page);
  await expect.poll(() => page.evaluate(() => window.__fom!.sees('moses'))).toBe(false);
});

test('the camera comes back to the player after the dove, not to an earlier scene', async ({ page }) => {
  await open(page, '&quality=low');
  // The upper room is framed first. The tower is far from it.
  await enter(page, 'pentecost', 'spirit');
  await phase(page, 'verse');
  await dismiss(page);
  // By way of the pool, as the chapter goes: the autopilot cannot see the walls of the room.
  await page.evaluate(() => { window.__fom!.skipTo('baptize'); window.__fom!.autopilot(true); });
  await expect.poll(async () => (await state(page)).near, { timeout: 30_000, intervals: [50] }).toBe(0);
  await page.evaluate(() => window.__fom!.skipTo('lookout'));
  await expect.poll(async () => (await state(page)).near, { timeout: 90_000, intervals: [50] }).toBe(0);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).step, { timeout: 20_000, intervals: [20] }).toBe('sneak');
  await page.evaluate(() => window.__fom!.autopilot(false));
  const landed = await page.evaluate(() => window.__fom!.eye());
  await page.waitForTimeout(3000);
  const rest = await page.evaluate(() => window.__fom!.eye());
  expect(Math.hypot(landed[0] - rest[0], landed[1] - rest[1], landed[2] - rest[2])).toBeLessThan(1);
});

test('the camera eases back to the player when a card closes', async ({ page }) => {
  await open(page, '&quality=low');
  await enter(page, 'nets', 'stow');
  await page.evaluate(() => window.__fom!.autopilot(true));
  await expect.poll(async () => (await state(page)).near, { timeout: 30_000, intervals: [40] }).toBe(0);
  await page.evaluate(() => { window.__fom!.autopilot(false); window.__fom!.skipTo('called'); });
  await phase(page, 'verse');
  await page.waitForTimeout(2500);
  // The biggest jump between two frames, beside the whole way the camera goes.
  const { jump, whole } = await page.evaluate(() => new Promise<{ jump: number; whole: number }>((resolve) => {
    const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
    const first = window.__fom!.eye();
    let last = first;
    let most = 0;
    const until = performance.now() + 3000;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    const look = () => {
      const now = window.__fom!.eye();
      most = Math.max(most, far(now, last));
      last = now;
      if (performance.now() < until) requestAnimationFrame(look);
      else resolve({ jump: most, whole: far(last, first) });
    };
    look();
  }));
  expect((await state(page)).step).toBe('follow');
  expect(whole).toBeGreaterThan(2);
  expect(jump).toBeLessThan(whole * 0.4);
});

test('the camera stays out of the houses in front of the Temple', async ({ page }) => {
  await open(page, '&quality=low');
  await enter(page, 'gate');
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await state(page)).x, { timeout: 10_000, intervals: [20] }).toBeGreaterThan(5);
  await page.keyboard.up('KeyD');
  await page.evaluate(() => window.__fom!.look(0));
  await page.keyboard.down('KeyS');
  await expect.poll(async () => (await state(page)).z, { timeout: 10_000, intervals: [20] }).toBeGreaterThan(25);
  await page.keyboard.up('KeyS');
  await page.evaluate(() => window.__fom!.look(0));
  await page.waitForTimeout(1500);
  const [x, , z] = await page.evaluate(() => window.__fom!.eye());
  expect(x).toBeGreaterThan(3.6);
  expect(x).toBeLessThan(9.2);
  // The house begins at z = 27.8.
  expect(z).toBeLessThan(27.8);
});

for (const beat of ['church', 'ephesus'] as const) {
  test(`inviting somebody sends nobody else back to where they began: ${beat}`, async ({ page }) => {
    await open(page, '&quality=low');
    await enter(page, beat, 'invite');
    await page.evaluate(() => window.__fom!.autopilot(true));
    await expect.poll(async () => (await state(page)).near, { timeout: 30_000, intervals: [40] }).not.toBeNull();
    const strangers = await page.evaluate(async () => {
      const before = new Set(window.__fom!.people());
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      while (window.__fom!.state().done < 1) await new Promise(requestAnimationFrame);
      await new Promise((done) => setTimeout(done, 200));
      return window.__fom!.people().filter((a) => !before.has(a)).length;
    });
    expect(strangers).toBe(0);
  });
}

test('a change of picture quality leaves Peter in the race', async ({ page }) => {
  await open(page, '&quality=medium');
  await enter(page, 'tomb', 'race');
  await page.evaluate(() => window.__fom!.autopilot(true));
  await expect.poll(async () => (await state(page)).z, { timeout: 60_000, intervals: [40] }).toBeLessThan(0);
  await page.evaluate(() => window.__fom!.autopilot(false));
  await page.getByRole('button', { name: 'Picture quality: medium' }).click();
  await page.waitForTimeout(500);
  await expect.poll(async () => (await peter(page)).length, { timeout: 15_000, intervals: [20] }).toBe(1);
  const [{ z: at }, { z }] = [(await peter(page))[0]!, await state(page)];
  expect(Math.abs(at - z)).toBeLessThan(8);
});

test('Peter is in his own boat behind the title, whoever was played last', async ({ page }) => {
  await open(page, '&quality=low');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('radio', { name: 'John' }).click();
  await page.reload();
  await page.waitForFunction(() => window.__fom?.state().ready);
  expect(await peter(page)).toHaveLength(1);
});

test('the mute button also stops a verse that is being read aloud', async ({ page }) => {
  await page.addInitScript(() => {
    const voice = { localService: true, lang: 'en-US', default: true };
    const fake = Object.assign(new EventTarget(), { speaking: false, getVoices: () => [voice], speak() { fake.speaking = true; }, cancel() { fake.speaking = false; } });
    Object.defineProperty(window, 'speechSynthesis', { value: fake });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { voice = null; } });
  });
  await open(page, '&quality=low');
  await enter(page, 'mountain', 'cloud');
  await phase(page, 'verse');
  const speaking = () => page.evaluate(() => speechSynthesis.speaking);
  const read = page.getByRole('button', { name: 'Read aloud' });
  await read.click();
  expect(await speaking()).toBe(true);
  await page.getByRole('button', { name: 'Sound off' }).click();
  expect(await speaking()).toBe(false);
  await expect(read).toBeHidden();
});
