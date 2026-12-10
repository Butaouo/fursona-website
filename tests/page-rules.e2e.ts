import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { expectThemeColors } from './theme';

type Edge = 'top' | 'bottom';
const edges: Edge[] = ['top', 'bottom'];

test.beforeEach(async ({ page }) => {
  await mkdir('reports', { recursive: true });
  await page.addInitScript(() => sessionStorage.setItem('longday:opening', 'seen'));
});

async function rulePoint(page: Page, edge: Edge) {
  const rule = page.locator('.page-rule-' + edge);
  await rule.scrollIntoViewIfNeeded();
  return rule.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return { x: Math.floor(bounds.width / 2), y: Math.floor(bounds.top + bounds.height / 2) };
  });
}

async function paintedRule(page: Page, edge: Edge, color: number[], evidence?: string) {
  await expect.poll(async () => {
    const { y } = await rulePoint(page, edge);
    const screenshot = await page.screenshot({ scale: 'css' });
    const { width: screenshotWidth, height } = await sharp(screenshot).metadata();
    // Headed desktop screenshots include the native scrollbar gutter.
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    if (y < 0 || y >= height || width > screenshotWidth) return 0;
    const row = await sharp(screenshot).extract({ left: 0, top: y, width, height: 1 })
      .toColourspace('srgb').removeAlpha().raw().toBuffer();
    let matching = 0;
    for (let x = 0; x < width; x++) {
      if (color.every((channel, i) => Math.abs(row[x * 3 + i] - channel) <= 2)) matching++;
    }
    const fraction = matching / width;
    if (fraction >= .99 && evidence) {
      await sharp(screenshot).toFile(evidence);
      console.log(edge, evidence, matching + '/' + width + ' gold pixels');
    }
    return fraction;
  }, { timeout: 15000, message: edge + ' rule must be painted across the viewport' }).toBeGreaterThanOrEqual(.99);
}

const day = [128, 80, 24];
const night = [243, 199, 118];

test('page rules retain their actual gold pixels after taps, repeated taps and touch gestures', async ({ page, hasTouch, browserName }, info) => {
  test.setTimeout(65000);
  await page.goto('./#/shop');
  await expect(page.locator('main h1')).toContainText('商品');
  await expect(page.locator('#main')).toBeFocused();
  const cdp = hasTouch && browserName === 'chromium' ? await page.context().newCDPSession(page) : undefined;
  for (const edge of edges) {
    await paintedRule(page, edge, day, `reports/${info.project.name}-${edge}-before-taps.png`);
    const point = await rulePoint(page, edge);
    if (hasTouch) {
      await page.touchscreen.tap(point.x, point.y);
    } else {
      await page.mouse.move(point.x, point.y);
      await page.mouse.click(point.x, point.y);
    }
    await paintedRule(page, edge, day);
    for (let i = 0; i < 20; i++) {
      if (hasTouch) await page.touchscreen.tap(point.x, point.y);
      else await page.mouse.click(point.x, point.y);
    }
    await paintedRule(page, edge, day, `reports/${info.project.name}-${edge}-after-20-taps.png`);

    if (cdp) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await new Promise(resolve => setTimeout(resolve, 650));
      await paintedRule(page, edge, day);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      const direction = point.y + 60 < page.viewportSize()!.height ? 1 : -1;
      for (const offset of [20, 40, 60]) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x, y: point.y + direction * offset }] });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else if (hasTouch) {
      // Playwright supports native taps in WebKit. Multi-step touch is modeled with pointer events.
      const target = page.locator('body');
      const input = { pointerId: 2, pointerType: 'touch', clientX: point.x, clientY: point.y, bubbles: true };
      await target.evaluate((body, data) => {
        document.elementFromPoint(data.clientX, data.clientY)?.dispatchEvent(new PointerEvent('pointerdown', data));
      }, input);
      await new Promise(resolve => setTimeout(resolve, 650));
      await paintedRule(page, edge, day);
      await target.dispatchEvent('pointerup', input);
      await target.dispatchEvent('pointerdown', input);
      await target.dispatchEvent('pointermove', { ...input, clientY: point.y + 60 });
      await page.evaluate(() => scrollBy({ top: 60, behavior: 'instant' }));
      await target.dispatchEvent('pointercancel', input);
    }
    await paintedRule(page, edge, day);
  }
  await cdp?.detach();
  await page.locator('header nav a[href="#/world"]').click();
  await expect(page.locator('main h1')).toContainText('世界觀');
  await paintedRule(page, 'top', day);
  await paintedRule(page, 'bottom', day);
});

test('rules render on every section and through appearance, language and motion changes', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('./#/');
  for (const route of ['', 'archive', 'archive?kind=diary', 'world', 'world/regions', 'world/relationships', 'shop', 'about']) {
    await page.evaluate(path => { location.hash = '#/' + path; }, route);
    await expect(page.locator('main h1')).toBeVisible();
    await paintedRule(page, 'top', day);
    await paintedRule(page, 'bottom', day);
  }
  const motion = page.locator('.motion-control');
  await page.getByTestId('theme-dark').click();
  await page.getByRole('button', { name: 'Switch to English', exact: true }).click();
  await motion.click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'still');
  for (const edge of edges) await paintedRule(page, edge, night);
  await motion.click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
  for (const edge of edges) await paintedRule(page, edge, night);
  await page.getByTestId('theme-system').click();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
    for (const edge of edges) await paintedRule(page, edge, colorScheme === 'light' ? day : night);
  }
});

test('world tabs preserve the same live glow and render the same background in both themes', async ({ page }, info) => {
  test.setTimeout(65000);
  await page.goto('./#/world');
  await expect(page.locator('main h1')).toContainText('世界觀');
  const glow = page.locator('.ambient .orb-one');
  const original = await glow.evaluateHandle(element => ({
    element, animation: element.getAnimations().find(candidate =>
      candidate instanceof CSSAnimation && candidate.animationName === 'ambient-drift'),
  }));
  for (const [route, title] of [['regions', '地區'], ['relationships', '關係網']]) {
    await page.locator(`a[href="#/world/${route}"]`).click();
    await expect(page.locator('main h1')).toContainText(title);
    expect(await original.evaluate(({ element, animation }) =>
      document.querySelector('.ambient .orb-one') === element && animation && element.getAnimations().find(candidate =>
      candidate instanceof CSSAnimation && candidate.animationName === 'ambient-drift') === animation
    )).toBe(true);
    await expect(page.locator('.ambient')).toHaveAttribute('data-scene', 'world');
  }

  await page.locator('.motion-control').click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'still');
  for (const theme of ['light', 'dark'] as const) {
    await page.getByTestId(`theme-${theme}`).click();
    // Compare the route visuals after the intentionally interpolated palette settles.
    await expectThemeColors(page, theme);
    await expect(page.locator('html')).not.toHaveAttribute('data-theme-changing', '');
    let reference: Buffer | undefined;
    for (const [route, title, key] of [['', '世界觀', 'world'], ['/regions', '地區', 'regions'], ['/relationships', '關係網', 'relationships']]) {
      await page.locator(`main a[href="#/world${route}"]`).click();
      await expect(page.locator('main h1')).toContainText(title);
      const screenshot = await page.screenshot({ scale: 'css', path: `reports/${info.project.name}-glow-${theme}-${key}.png` });
      // Sample the viewport gutter outside page text, glass surfaces and controls.
      const { width } = await sharp(screenshot).metadata();
      const pixels = await sharp(screenshot).extract({ left: width - 8, top: 16, width: 5, height: 60 }).removeAlpha().raw().toBuffer();
      if (reference) expect(pixels.equals(reference), theme + ' ' + key + ' gutter pixels match').toBe(true);
      else reference = pixels;
    }
  }
});
