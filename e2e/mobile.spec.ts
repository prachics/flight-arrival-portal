import { confirmButton, expect, fillForm, heading, review, signIn, test } from './fixtures';

test('phone smoke: tap a suggestion, review and send, with no sideways scrolling', async ({
  page,
  api,
  guest,
}) => {
  const fitsWidth = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await signIn(page, guest);
  expect(await fitsWidth()).toBe(true);

  await fillForm(page);
  const airline = page.getByLabel('Airline', { exact: true });
  await airline.fill('del');
  await page.getByRole('option', { name: /^Delta Air Lines/ }).tap();
  await expect(airline).toHaveValue('Delta Air Lines');
  expect(await fitsWidth()).toBe(true);

  await review(page);
  expect(await fitsWidth()).toBe(true);
  await confirmButton(page).tap();
  await expect(heading(page, "You're all set")).toBeVisible();
  expect(await fitsWidth()).toBe(true);
  expect(api.requests).toHaveLength(1);
});
