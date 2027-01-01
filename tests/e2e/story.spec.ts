import { expect, test } from '@playwright/test';
import { BEATS } from '../../src/data/beats';
import { open, playChapter, state } from './play';

// One test per chapter, so they can run side by side. Each ends by pressing Next into the following
// chapter, so together they cover the whole road from the night boat to the ending.
for (const [i, beat] of BEATS.entries()) {
  test(`chapter ${i + 1}, ${beat.title}, plays to its end`, async ({ page, hasTouch }) => {
    const seen = await open(page);
    if (i === 0) {
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await page.getByRole('button', { name: 'Start', exact: true }).click();
    } else {
      await page.evaluate((id) => window.__fom!.goTo(id), beat.id);
    }
    expect((await state(page)).beat).toBe(i);

    const steps = await playChapter(page, hasTouch);
    // Very short steps can fall between two looks at the page, but the order never changes.
    const order = beat.steps.map((s) => s.id);
    expect(steps).toEqual(order.filter((id) => steps.includes(id)));
    expect(steps).toContain(order.at(-1));

    if (i + 1 < BEATS.length) {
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
