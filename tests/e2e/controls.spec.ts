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
