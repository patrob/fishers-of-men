import { expect, test, type Page } from '@playwright/test';
import { open, state } from './play';

const start = async (page: Page) => {
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(async () => (await state(page)).ready).toBe(true);
};

test('only Peter can be chosen, and the other ten are waiting', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('radio')).toHaveCount(11);
  await expect(page.getByRole('radio', { disabled: false })).toHaveCount(1);
  await expect(page.getByRole('radio', { name: 'Peter' })).toBeChecked();
});

test('the player can steer by hand to the first fishing spot and cast', async ({ page, hasTouch }) => {
  await open(page);
  await start(page);
  // The first spot is up and to the left of the boat.
  if (hasTouch) {
    const box = (await page.locator('#joystick-base').boundingBox())!;
    const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 44, cy - 36, { steps: 4 });
  } else {
    await page.keyboard.down('ArrowLeft');
    await page.keyboard.down('ArrowUp');
  }
  await expect.poll(async () => (await state(page)).near, { timeout: 15_000, intervals: [50] }).toBe(0);
  if (hasTouch) {
    await page.mouse.up();
    await page.getByRole('button', { name: 'Act', exact: true }).tap({ force: true });
  } else {
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('Space');
  }
  await expect.poll(async () => (await state(page)).done, { timeout: 15_000 }).toBe(1);
});

test('one finger steers while another presses the button', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test send two real touches at once');
  const context = await browser.newContext({ viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page);
  await start(page);
  const cdp = await context.newCDPSession(page);
  const centre = async (selector: string) => {
    const b = (await page.locator(selector).boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const stick = await centre('#joystick-base');
  const button = await centre('.action');
  const finger = { x: stick.x - 44, y: stick.y - 36, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...stick, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [finger] });
  await expect.poll(async () => (await state(page)).near, { timeout: 15_000, intervals: [30] }).toBe(0);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger, { ...button, id: 2 }] });
  await expect.poll(async () => (await state(page)).acting).toBe(true);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await context.close();
});

test('replaying a chapter starts it afresh', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { window.__fom!.goTo('loaves'); window.__fom!.autopilot(true); });
  await expect.poll(async () => (await state(page)).near, { timeout: 15_000 }).toBe(0);
  await page.evaluate(() => { window.__fom!.autopilot(false); window.__fom!.goTo('loaves'); });
  await expect.poll(async () => { const s = await state(page); return s.ready && s.near === null && s.z > 6; }).toBe(true);
});

/** Stops the page dead, the way returning from another app can. */
const stall = (page: Page, ms: number) => page.evaluate((length) => {
  const until = performance.now() + length;
  while (performance.now() < until);
}, ms);

test('a long stall cannot push Peter out of the world', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__fom!.goTo('loaves'));
  await expect.poll(async () => (await state(page)).ready).toBe(true);
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await state(page)).x, { timeout: 15_000, intervals: [30] }).toBeLessThan(-15.5);
  for (let i = 0; i < 3; i++) {
    await stall(page, 700);
    await page.waitForTimeout(150);
  }
  await page.keyboard.up('ArrowLeft');
  // Nor fling him into the sky: the physics once turned a long frame into a launch.
  expect((await state(page)).y).toBeLessThan(1);
  expect((await state(page)).x).toBeGreaterThan(-17);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await state(page)).x, { timeout: 8_000 }).toBeGreaterThan(-14);
});

test('Peter cannot walk through Jesus', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__fom!.goTo('loaves'));
  await expect.poll(async () => (await state(page)).ready).toBe(true);
  await page.keyboard.down('ArrowUp');
  // Watch every frame: passing through takes only a moment.
  const closest = await page.evaluate(() => new Promise<number>((resolve) => {
    let nearest = Infinity;
    const until = performance.now() + 5000;
    const look = () => {
      const { x, z } = window.__fom!.state();
      nearest = Math.min(nearest, Math.hypot(x, z + 3.8));
      if (performance.now() < until) requestAnimationFrame(look);
      else resolve(nearest);
    };
    look();
  }));
  expect(closest).toBeLessThan(1.5);
  expect(closest).toBeGreaterThan(0.55);
});

test('mashing the button cannot hide a verse, and a finished chapter stays unlocked', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { window.__fom!.goTo('catch'); window.__fom!.autopilot(true); });
  await expect.poll(async () => (await state(page)).phase, { timeout: 20_000, intervals: [20] }).toBe('verse');
  const verse = page.getByRole('dialog', { name: 'Luke 5:4' });
  for (let i = 0; i < 5; i++) await page.keyboard.press('Space');
  await expect(verse).toBeVisible();

  // Mash through the rest, then leave by the Home button while the chapter card is open.
  await expect(async () => {
    await page.keyboard.press('Space');
    expect((await state(page)).phase).toBe('beatDone');
  }).toPass({ intervals: [60], timeout: 60_000 });
  await page.getByRole('button', { name: 'Home' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: '3. Loaves and Fish' })).toBeEnabled();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(async () => (await state(page)).beat).toBe(2);
});

test('Space travels on the map, and still acts after a button was clicked', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__fom!.goTo('church'));
  await expect.poll(async () => (await state(page)).ready).toBe(true);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).step, { timeout: 10_000 }).toBe('lookout');
  await page.evaluate(() => { window.__fom!.skipTo('invite'); window.__fom!.autopilot(true); });
  await expect.poll(async () => (await state(page)).near, { timeout: 15_000 }).not.toBeNull();
  await page.getByRole('button', { name: 'Sound off' }).click();
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).done, { timeout: 5_000 }).toBe(1);
});
