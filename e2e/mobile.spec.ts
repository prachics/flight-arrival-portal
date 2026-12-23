import {
  confirmButton,
  details,
  expect,
  fillForm,
  heading,
  review,
  signIn,
  summarySpare,
  test,
  UNLISTED_AIRLINE,
} from './fixtures';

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

test('phone: fixing errors one by one never moves the field being fixed', async ({
  page,
  guest,
}) => {
  await signIn(page, guest);
  await page.getByRole('button', { name: 'Review flight details' }).click();
  const values = details();
  for (const [message, label, value] of [
    ['Enter the airline', 'Airline', UNLISTED_AIRLINE],
    ['Enter your flight number', 'Flight number', values.flightNumber],
    ['Enter your arrival date', 'Arrival date', values.arrivalDate],
    ['Enter your arrival time', 'Arrival time', values.arrivalTime],
    ['Enter the number of travelers', 'Number of travelers', values.numOfGuests],
  ] as const) {
    await page.getByRole('link', { name: message }).tap();
    const input = page.getByLabel(label, { exact: true });
    const before = await input.evaluate((el) => el.getBoundingClientRect().top);
    await input.fill(value);
    if (label === 'Airline') await page.keyboard.press('Escape');
    await expect(page.getByRole('link', { name: message })).toHaveCount(0);
    const after = await input.evaluate((el) => el.getBoundingClientRect().top);
    expect(Math.abs(after - before), label).toBeLessThan(1);
  }
  expect(await summarySpare(page), 'held space given back').toBe(0); // scrolled: done in place
});
