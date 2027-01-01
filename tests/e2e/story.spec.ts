import { expect, test } from '@playwright/test';
import { BEATS } from '../../src/data/beats';
import { TUNING } from '../../src/data/tuning';
import { open, playChapter, state } from './play';

// One test per chapter, so they can run side by side. Each ends by pressing Next into the following
// chapter, so together they cover the whole road from the night boat to the ending.
for (const [i, beat] of BEATS.entries()) {
  test(`chapter ${i + 1}, ${beat.title}, plays to its end`, async ({ page, hasTouch }, { project }) => {
    // Between them the three browsers play every picture quality: Low here, and by default High in WebKit and Medium on the iPad.
    const seen = await open(page, project.name === 'chromium' ? '&quality=low' : '');
    if (i === 0) {
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await page.getByRole('button', { name: 'Start', exact: true }).click();
    } else {
      await page.evaluate((id) => window.__fom!.goTo(id), beat.id);
    }
    expect((await state(page)).beat).toBe(i);

    await playChapter(page, hasTouch);
    expect(await page.evaluate(() => window.__fom!.visited())).toEqual(beat.steps.map((s) => s.id));
    if (beat.id === 'catch' || beat.id === 'loaves') expect(await page.evaluate(() => window.__fom!.sees('jesus'))).toBe(true);
    // A blank or broken scene is a few flat colours, which makes a tiny PNG.
    expect((await page.locator('canvas').screenshot()).byteLength).toBeGreaterThan(120_000);

    if (i + 1 < BEATS.length) {
      // The card ignores presses while it settles; after that, one press must be enough.
      await page.waitForTimeout(TUNING.cardHoldSeconds * 1000 + 100);
      await page.getByRole('button', { name: 'Next', exact: true }).click({ force: true });
      await expect.poll(async () => { const s = await state(page); return [s.beat, s.phase, s.ready]; }).toEqual([i + 1, 'play', true]);
    } else {
      expect((await state(page)).ended).toBe(true);
      await page.getByRole('button', { name: 'Play again' }).click();
      await expect(page.getByRole('radio', { name: 'Peter' })).toBeVisible();
    }
    expect(seen.errors).toEqual([]);
    expect(seen.strangers).toEqual([]);
  });
}
