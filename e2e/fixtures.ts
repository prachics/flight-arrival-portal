import { randomUUID } from 'node:crypto';
import { Page, Request, Route, expect, test as base } from '@playwright/test';

const APPS = ['http://localhost:4300', 'http://localhost:4301']; // e2e build, e2e-mock build
const EMULATOR = 'http://127.0.0.1:9099';
/** The e2e build submits here (src/environments/environment.e2e.ts); the `api` fixture answers. */
const API_PATH = '/e2e-api/flightInfoChallenge';

export interface Guest {
  email: string;
  password: string;
}

type Reply = { status: number; body: string } | 'network-error' | 'hold';

export interface Api {
  /** Every submission the app sent, in order. */
  readonly requests: Request[];
  /** How the next submissions are answered. Default: 200 `true`, the success response. */
  reply(reply: Reply): void;
  /** Answers the submissions held by `reply('hold')`. */
  release(status: number, body: string): Promise<void>;
}

export const test = base.extend<{ api: Api; guest: Guest }>({
  page: async ({ page }, use) => {
    const outside: string[] = [];
    const errors: string[] = [];
    // Nothing leaves the machine: only the app and the Auth Emulator are reachable.
    await page.context().route('**/*', (route) => {
      const url = route.request().url();
      if (APPS.some((app) => url.startsWith(app)) || url.startsWith(EMULATOR))
        return route.fallback();
      outside.push(url);
      return route.abort('blockedbyclient');
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await use(page);
    expect(outside, 'requests outside this machine').toEqual([]);
    expect(errors, 'uncaught errors in the page').toEqual([]);
  },

  // Automatic, so every test answers submissions itself, even one that never asks for `api`.
  api: [
    async ({ page }, use) => {
      const requests: Request[] = [];
      const held: Route[] = [];
      let next: Reply = { status: 200, body: 'true' };
      await page.route(`**${API_PATH}`, async (route) => {
        requests.push(route.request());
        if (next === 'hold') held.push(route);
        else if (next === 'network-error') await route.abort('failed');
        else
          await route.fulfill({
            status: next.status,
            contentType: 'application/json',
            body: next.body,
          });
      });
      await use({
        requests,
        reply: (reply) => (next = reply),
        release: async (status, body) => {
          // A request abandoned by a page reload can no longer be answered.
          for (const route of held.splice(0))
            await route
              .fulfill({ status, contentType: 'application/json', body })
              .catch(() => undefined);
        },
      });
    },
    { auto: true },
  ],

  // A new synthetic account in the Auth Emulator for each test; nothing is created in Firebase.
  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures must destructure
  guest: async ({}, use) => {
    await use(await createGuest());
  },
});
export { expect };

export async function createGuest(): Promise<Guest> {
  const guest = {
    email: `guest-${randomUUID()}@example.test`,
    password: `Synthetic-${randomUUID()}`,
  };
  const response = await fetch(
    `${EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...guest, returnSecureToken: false }),
    },
  );
  if (!response.ok) throw new Error(`Auth Emulator sign-up failed: ${response.status}`);
  return guest;
}

export const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true });

export async function signIn(page: Page, guest: Guest): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(guest.email);
  await page.getByLabel('Password', { exact: true }).fill(guest.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(heading(page, 'Your arrival flight')).toBeVisible();
}

/** 30 days from today in the browser's (and runner's) time zone: never a past or far-future warning. */
function arrivalDate(): string {
  const d = new Date(Date.now() + 30 * 86_400_000);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-');
}

export const details = () => ({
  airline: 'Delta Air Lines',
  flightNumber: 'dl 123',
  arrivalDate: arrivalDate(),
  arrivalTime: '14:30',
  numOfGuests: '2',
  comments: 'Synthetic e2e booking',
});

/**
 * An airline with no suggestions, for tests that measure layout: an opening list scrolls itself
 * into view when the field is low on the screen, which would hide what those tests check.
 */
export const UNLISTED_AIRLINE = 'Synthetic Charter Air';

/** The exact contract body for `details()`. */
export const payload = () => ({
  ...details(),
  flightNumber: 'DL 123',
  numOfGuests: 2,
});

export async function fillForm(page: Page, values = details()): Promise<void> {
  await page.getByLabel('Airline', { exact: true }).fill(values.airline);
  await page.keyboard.press('Escape'); // close the suggestions, as a guest who typed the name would
  await page.getByLabel('Flight number').fill(values.flightNumber);
  await page.getByLabel('Arrival date').fill(values.arrivalDate);
  await page.getByLabel('Arrival time').fill(values.arrivalTime);
  await page.getByLabel('Number of travelers').fill(values.numOfGuests);
  await page.getByLabel('Comments').fill(values.comments);
}

export async function review(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Review flight details' }).click();
  await expect(heading(page, 'Review your flight details')).toBeVisible();
}

export const confirmButton = (page: Page) => page.getByRole('button', { name: 'Confirm and send' });
export const signOutButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: 'Sign out' });

/** Blank height held below the summary box: 0 once given back. */
export const summarySpare = (page: Page) =>
  page
    .locator('.summary-space')
    .evaluate(
      (space) => space.offsetHeight - space.querySelector<HTMLElement>('.alert')!.offsetHeight,
    );
