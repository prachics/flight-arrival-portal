import { Page, Route } from '@playwright/test';
import { expect, heading, signIn, test } from './fixtures';

// The flight page is lazy: its code is its own file, downloaded when first needed (B0).

/** Text found only in the flight page's code. */
const FLIGHT_CODE = 'Where to find these details';

/** Answers every request for the flight page's code with `answer` while `when()` holds. */
async function onFlightCode(
  page: Page,
  when: () => boolean,
  answer: (route: Route) => Promise<void>,
) {
  const requests: string[] = [];
  await page.route(/\.js(\?|$)/, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (!body.includes(FLIGHT_CODE)) return route.fulfill({ response, body });
    requests.push(route.request().url());
    return when() ? answer(route) : route.fulfill({ response, body });
  });
  return requests;
}

/** Page loads in this tab: 1 for the first, +1 for each reload. Counted when the page is
 *  requested, so before any of its code; the router's in-page URL changes are not counted. */
function countLoads(page: Page) {
  const loads = { count: 0 };
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) loads.count++;
  });
  return loads;
}

const reloadScreen = (page: Page) => heading(page, "This page didn't finish loading");

test("the form's code is downloaded only once sign-in starts, and again after a refresh", async ({
  page,
  guest,
}) => {
  const requests = await onFlightCode(
    page,
    () => false,
    async () => undefined,
  );
  await page.goto('/sign-in');
  await expect(heading(page, 'Welcome! Let us know when you arrive')).toBeVisible();
  expect(requests, 'not part of the first load').toHaveLength(0);

  await page.getByLabel('Email').fill(guest.email);
  await page.getByLabel('Password', { exact: true }).fill(guest.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(heading(page, 'Your arrival flight')).toBeVisible();
  expect(requests).toHaveLength(1);

  await page.reload(); // the restored session opens the form directly
  await expect(heading(page, 'Your arrival flight')).toBeVisible();
  expect(requests).toHaveLength(2);
});

test('a tab left open across a deploy (the old file is gone): one reload, then the form opens', async ({
  page,
  guest,
}) => {
  const loads = countLoads(page);
  // Firebase Hosting answers a missing file with index.html, which the browser refuses as code.
  await onFlightCode(
    page,
    () => loads.count === 1,
    (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title>' }),
  );

  await signIn(page, guest); // waits for the form, which appears after the reload
  expect(loads.count, 'exactly one automatic reload').toBe(2);
  expect(await page.evaluate(() => sessionStorage.getItem('page-load-reloaded'))).toBeNull();
  await expect(reloadScreen(page)).toHaveCount(0);
});

test('a download that keeps failing: one reload, then the reload screen and no other reload; Reload page recovers', async ({
  page,
  guest,
}) => {
  const loads = countLoads(page);
  let failing = true;
  await onFlightCode(
    page,
    () => failing,
    (route) => route.abort('failed'),
  );

  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(guest.email);
  await page.getByLabel('Password', { exact: true }).fill(guest.password);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(reloadScreen(page)).toBeFocused();
  await expect(page).toHaveTitle("Page didn't load – Flight Arrival Details");
  expect(loads.count, 'the screen came after exactly one automatic reload').toBe(2);
  await expect(page.getByRole('banner').getByRole('button', { name: 'Sign out' })).toBeVisible();

  failing = false; // the connection is back
  await page.getByRole('button', { name: 'Reload page' }).click();
  await expect(heading(page, 'Your arrival flight')).toBeVisible();
  expect(loads.count).toBe(3);
});
