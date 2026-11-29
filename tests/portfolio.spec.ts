import { test, expect } from '@playwright/test';

const routes = ['/', '/backend', '/qa', '/dados', '/suporte', '/martech'];

for (const route of routes) {
  test(`route ${route} loads without console errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const res = await page.goto(route);
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();
    expect(errors, `console errors on ${route}`).toEqual([]);
  });
}

test('niche routes are marked noindex', async ({ page }) => {
  for (const route of ['/backend', '/qa', '/dados', '/suporte', '/martech']) {
    await page.goto(route);
    const robots = await page.locator('meta[name="robots"]').getAttribute('content');
    expect(robots, route).toContain('noindex');
  }
});

test('no track cross-navigation: /qa has no links to other fronts', async ({ page }) => {
  await page.goto('/qa');
  const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? ''));
  for (const other of ['/backend', '/dados', '/suporte', '/martech']) {
    expect(hrefs.filter((h) => h === other || h.startsWith(other + '/')), other).toEqual([]);
  }
});

test('unknown route returns 404 page', async ({ page }) => {
  const res = await page.goto('/this-route-does-not-exist');
  expect(res?.status()).toBe(404);
});
