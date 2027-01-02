import { expect, test } from '@playwright/test';
import { BEATS } from '../../src/data/beats';
import { heroOf, nextOf, roadOf } from '../../src/data/roads';
import { TUNING } from '../../src/data/tuning';
import { open, playChapter, state } from './play';

// One test per chapter, so they can run side by side. Each ends by pressing Next into the following
// chapter, so together they cover both roads: Peter's from the night boat, and John's from the nets, each to its ending.
for (const [i, beat] of BEATS.entries()) {
  const hero = heroOf(i);
  const road = roadOf(hero);
  const next = nextOf(i);
  test(`${hero.name} ${road.indexOf(i) + 1}, ${beat.title}, plays to its end`, async ({ page }, { project }) => {
    // WebKit plays on High, the default. Chromium plays half of the chapters on Low and half on Medium.
    const seen = await open(page, project.name === 'chromium' ? `&quality=${i % 2 ? 'medium' : 'low'}` : '');
    if (road[0] === i) {
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await page.getByRole('radio', { name: hero.name }).click();
      await page.getByRole('button', { name: 'Start', exact: true }).click();
    } else {
      await page.evaluate((id) => window.__fom!.goTo(id), beat.id);
    }
    expect((await state(page)).beat).toBe(i);

    await playChapter(page);
    expect(await page.evaluate(() => window.__fom!.visited())).toEqual(beat.steps.map((s) => s.id));
    if (['catch', 'loaves', 'nets', 'mountain'].includes(beat.id)) expect(await page.evaluate(() => window.__fom!.sees('jesus'))).toBe(true);
    // His shining clothes once sent him back to the foot of the mountain.
    if (beat.id === 'mountain') expect(await page.evaluate(() => window.__fom!.distanceTo('jesus'))).toBeLessThan(5);
    // A blank or broken scene is a few flat colours, which makes a tiny PNG.
    expect((await page.locator('canvas').screenshot()).byteLength).toBeGreaterThan(120_000);

    if (next !== undefined) {
      // The card ignores presses while it settles; after that, one press must be enough.
      await page.waitForTimeout(TUNING.cardHoldSeconds * 1000 + 100);
      await page.getByRole('button', { name: 'Next', exact: true }).click({ force: true });
      await expect.poll(async () => { const s = await state(page); return [s.beat, s.phase, s.ready]; }).toEqual([next, BEATS[next]!.note ? 'note' : 'play', true]);
    } else {
      expect((await state(page)).ended).toBe(true);
      await page.getByRole('button', { name: 'Play again' }).click();
      await expect(page.getByRole('radio', { name: hero.name })).toBeChecked();
    }
    expect(seen.errors).toEqual([]);
    expect(seen.strangers).toEqual([]);
  });
}
