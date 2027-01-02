import { expect, test, type Page } from '@playwright/test';
import { open, playChapter, state } from './play';

const chapter = (page: Page, name: string) => page.getByRole('navigation', { name: 'Chapters' }).getByRole('button', { name });

test('each disciple keeps their own place, and the last one played is still chosen', async ({ page }) => {
  const seen = await open(page, '&quality=low');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('radio', { name: 'John' }).click();
  await expect(chapter(page, '1. Mending the Nets')).toBeEnabled();
  await expect(chapter(page, '2. The Bright Mountain')).toBeDisabled();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(async () => (await state(page)).discipleId).toBe('john');
  await playChapter(page);

  await page.reload();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'John' })).toBeChecked();
  await expect(chapter(page, '2. The Bright Mountain')).toBeEnabled();
  await page.getByRole('radio', { name: 'Peter' }).click();
  await expect(chapter(page, '1. The Long Night')).toBeEnabled();
  await expect(chapter(page, '2. The Great Catch')).toBeDisabled();
  expect(seen.errors).toEqual([]);
});

test('the chapter in Ephesus says that it is church tradition, before it starts and in the log', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__fom!.goTo('ephesus'));
  const card = page.getByRole('dialog', { name: 'About this chapter' });
  await expect(card).toContainText('This chapter is not in the Bible');
  await expect(card).toContainText('Church tradition');
  await page.waitForTimeout(1200);
  await card.getByRole('button', { name: 'Continue' }).click({ force: true });
  await expect(card).toBeHidden();
  await page.evaluate(() => window.__fom!.skipTo('invite'));
  await page.getByRole('button', { name: 'Mission log' }).click();
  await expect(page.getByRole('dialog', { name: 'Mission log' })).toContainText('not in the Bible');
});

/** Listens to everything the page sends to the speakers. */
const tapSpeakers = (page: Page) => page.addInitScript(() => {
  const connect = AudioNode.prototype.connect as (this: AudioNode, ...rest: unknown[]) => AudioNode;
  const taps: AnalyserNode[] = [];
  AudioNode.prototype.connect = function (this: AudioNode, ...rest: unknown[]) {
    if (rest[0] instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) {
      const tap = this.context.createAnalyser();
      tap.fftSize = 2048;
      connect.call(this, tap);
      taps.push(tap);
    }
    return connect.apply(this, rest);
  } as typeof AudioNode.prototype.connect;
  (window as unknown as { loudness: () => number }).loudness = () => Math.max(0, ...taps.map((tap) => {
    const wave = new Float32Array(tap.fftSize);
    tap.getFloatTimeDomainData(wave);
    return Math.max(...wave.map(Math.abs));
  }));
});
/** The loudest moment in the next second and a half. */
const loudest = (page: Page) => page.evaluate(async () => {
  let peak = 0;
  for (let i = 0; i < 50; i++) {
    peak = Math.max(peak, (window as unknown as { loudness: () => number }).loudness());
    await new Promise((done) => setTimeout(done, 30));
  }
  return peak;
});

test('there is music, the mute button silences it, and both are remembered', async ({ page }) => {
  await tapSpeakers(page);
  const seen = await open(page, '&quality=low');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(() => loudest(page), { timeout: 20_000 }).toBeGreaterThan(0.01);
  expect(await loudest(page)).toBeLessThanOrEqual(1);

  await page.getByRole('button', { name: 'Sound off' }).click();
  await expect.poll(() => loudest(page), { timeout: 10_000 }).toBeLessThan(0.0005);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sound on' })).toBeVisible();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForTimeout(1500);
  expect(await loudest(page)).toBeLessThan(0.0005);
  await page.getByRole('button', { name: 'Sound on' }).click();
  await expect.poll(() => loudest(page), { timeout: 20_000 }).toBeGreaterThan(0.01);
  expect(seen.errors).toEqual([]);
});

test('the mouse speed changes how far the camera turns, and is remembered', async ({ page }) => {
  await open(page, '&quality=low');
  await page.evaluate(() => window.__fom!.goTo('loaves'));
  await expect.poll(async () => (await state(page)).ready).toBe(true);
  const button = page.getByRole('button', { name: 'Mouse speed' });
  const slider = page.getByRole('slider', { name: 'Mouse speed' });
  // A browser under test has no mouse to lock, so the lock is pretended and the real handler does the rest.
  const turn = () => page.evaluate(() => {
    const canvas = document.querySelector('canvas')!;
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => canvas });
    const before = window.__fom!.state().yaw;
    window.dispatchEvent(new PointerEvent('pointermove', { movementX: 100, movementY: 0 }));
    // Let go again, as Esc does: a locked mouse cannot reach the buttons.
    Reflect.deleteProperty(document, 'pointerLockElement');
    return Math.abs(window.__fom!.state().yaw - before);
  });
  const set = async (key: 'Home' | 'End') => {
    await button.click();
    await slider.press(key);
    await button.click();
    await expect(slider).toBeHidden();
  };
  await set('Home');
  const slow = await turn();
  await set('End');
  const fast = await turn();
  expect(slow).toBeGreaterThan(0);
  expect(fast / slow).toBeCloseTo(12, 1);

  await page.reload();
  await button.click();
  await expect(slider).toHaveValue('3');
});
