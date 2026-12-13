import { expect, test, type Page } from '@playwright/test';

const ROUTES = [
  { path: '/', heading: 'PluginWeb Workspace', nav: 'Overview' },
  { path: '/diagrams', heading: 'Diagram Canvas', nav: 'Diagram Canvas' },
  { path: '/markdown', heading: 'Markdown Visualizer', nav: 'Markdown Docs' },
  { path: '/inspector', heading: 'Platform Inspector', nav: 'Inspector' },
];

// Console/page errors are collected per test (stored on the page) and asserted
// at teardown, so an error in one test never blames another.
test.beforeEach(({ page }) => {
  (page as Page & { __errors?: string[] }).__errors = [];
  const sink = (page as Page & { __errors?: string[] }).__errors!;
  page.on('pageerror', (err) => sink.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') sink.push(`console.error: ${msg.text()}`);
  });
});

test.afterEach(({ page }) => {
  const sink = (page as Page & { __errors?: string[] }).__errors ?? [];
  expect(sink, `App logged errors:\n${sink.join('\n')}`).toEqual([]);
});

const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 768;

test.describe('routes', () => {
  for (const r of ROUTES) {
    test(`renders ${r.path} with page heading`, async ({ page }) => {
      await page.goto(r.path);
      await expect(page.getByRole('heading', { level: 1, name: r.heading })).toBeVisible();
      // The sidebar only exists on >=md viewports.
      if (isDesktop(page)) {
        await expect(page.getByRole('navigation', { name: 'Plugin navigation' })).toBeVisible();
      }
    });
  }

  test('unknown route shows a 404 empty state with an h1', async ({ page }) => {
    await page.goto('/definitely-not-a-route');
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await page.getByRole('button', { name: 'Go to Overview' }).click();
    await expect(page).toHaveURL('/');
  });

  test('sidebar navigates between plugins', async ({ page }) => {
    test.skip(!isDesktop(page), 'desktop sidebar only');
    await page.goto('/');
    await page.getByRole('link', { name: 'Markdown Docs' }).click();
    await expect(page).toHaveURL('/markdown');
    await expect(page.getByRole('heading', { level: 1, name: 'Markdown Visualizer' })).toBeVisible();
  });
});

test('command palette opens via Cmd/Ctrl+K and navigates', async ({ page }) => {
  await page.goto('/');
  // Wait for the app to be interactive before pressing the global shortcut.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByPlaceholder(/Type a command/i).fill('markdown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/markdown');
});

test('theme toggle persists dark mode across reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
});

// Regression guard for the Tailwind v4 @source scanning bug: when the ui-kit
// stylesheet stops scanning packages/plugins, every fixed size/padding utility
// vanishes and controls collapse to content height (16px instead of 32px).
test('design-system control sizes are applied (CSS source scanning regression)', async ({ page }) => {
  await page.goto('/');
  const themeToggle = page.getByRole('button', { name: 'Switch to dark mode' });
  await expect(themeToggle).toHaveCSS('width', '32px');
  await expect(themeToggle).toHaveCSS('height', '32px');

  const card = page.locator('main .shadow-\\[var\\(--shadow-card\\)\\]').first();
  await expect(card).toHaveCSS('padding', '20px');

  const pageShell = page.locator('main > div').first();
  const maxW = await pageShell.evaluate((el) => getComputedStyle(el).maxWidth);
  expect(['1152px', '72rem']).toContain(maxW);
});

test('welcome metric cards in one row share equal height and top (alignment)', async ({ page }) => {
  test.skip(!isDesktop(page), 'desktop grid only');
  await page.goto('/');
  const cards = page.locator('main .grid').first().locator(':scope > div');
  const boxes = await cards.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom };
    }),
  );
  const inRow = boxes.filter((b) => Math.abs(b.top - boxes[0].top) < 2);
  expect(inRow.length).toBeGreaterThanOrEqual(2);
  for (const b of inRow) {
    expect(Math.abs(b.top - inRow[0].top)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.bottom - inRow[0].bottom)).toBeLessThanOrEqual(1);
  }
});

test('diagram canvas tidy layout rearranges nodes dynamically', async ({ page }) => {
  await page.goto('/diagrams');
  const firstNode = page.locator('.react-flow__node').first();
  await expect(firstNode).toBeVisible();
  const before = await firstNode.evaluate((el) => el.style.transform);
  await page.getByRole('button', { name: 'Tidy' }).click();
  await expect
    .poll(async () => firstNode.evaluate((el) => el.style.transform), { timeout: 5_000 })
    .not.toBe(before);
});

test.describe('mobile', () => {
  test('no horizontal overflow on any route', async ({ page }) => {
    test.skip(isDesktop(page), 'mobile only');
    for (const r of ROUTES) {
      await page.goto(r.path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${r.path} overflows horizontally by ${overflow}px`).toBeLessThanOrEqual(1);
    }
  });

  test('burger menu opens the navigation drawer', async ({ page }) => {
    test.skip(isDesktop(page), 'mobile only');
    await page.goto('/');
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const drawer = page.getByRole('navigation', { name: 'Plugin navigation' });
    await expect(drawer).toBeVisible();
    await page.getByRole('link', { name: 'Diagram Canvas' }).click();
    await expect(page).toHaveURL('/diagrams');
    await expect(drawer).toBeHidden();
  });
});

test('keyboard focus shows a visible ring', async ({ page }) => {
  await page.goto('/');
  const first = page.getByRole('button', { name: /^Commands/ });
  await first.focus();
  const ring = await first.evaluate((el) => {
    const s = getComputedStyle(el);
    return s.outlineStyle !== 'none' || (s.boxShadow && s.boxShadow !== 'none');
  });
  expect(ring, 'focused button must show an outline or ring').toBe(true);
});
