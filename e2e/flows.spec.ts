import {
  confirmButton,
  createGuest,
  details,
  expect,
  fillForm,
  heading,
  payload,
  review,
  signIn,
  signOutButton,
  UNLISTED_AIRLINE,
  summarySpare,
  test,
} from './fixtures';

const NOT_CONFIRMED = "We couldn't confirm that your details were received.";

test('a signed-out visitor is sent to sign in', async ({ page }) => {
  await page.goto('/flight');
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(heading(page, 'Share your arrival details')).toBeVisible();
});

test('happy path: the exact contract is sent once and success is shown', async ({
  page,
  api,
  guest,
}) => {
  await signIn(page, guest);
  await fillForm(page);
  await review(page);
  await confirmButton(page).click();
  await expect(heading(page, 'Flight details received')).toBeVisible();
  await expect(page.getByText(/demo mode/i)).toHaveCount(0); // production-like build: really sent

  expect(api.requests).toHaveLength(1);
  const [request] = api.requests;
  expect(request.method()).toBe('POST');
  const headers = await request.allHeaders();
  expect(headers['token']).toBe('e2e-placeholder-token');
  expect(headers['candidate']).toBe('Prachi Saibewar');
  expect(headers['content-type']).toBe('application/json');
  expect(request.postDataJSON()).toEqual(payload());
});

test('a rejection keeps every entry for editing', async ({ page, api, guest }) => {
  api.reply({ status: 200, body: 'false' });
  await signIn(page, guest);
  await fillForm(page);
  await review(page);
  await confirmButton(page).click();
  await expect(heading(page, 'Your details were not accepted')).toBeVisible();

  await page.getByRole('button', { name: 'Edit details' }).click();
  await expect(heading(page, 'Your arrival flight')).toBeVisible();
  const values = details();
  await expect(page.getByLabel('Airline', { exact: true })).toHaveValue(values.airline);
  await expect(page.getByLabel('Flight number')).toHaveValue(values.flightNumber);
  await expect(page.getByLabel('Arrival date')).toHaveValue(values.arrivalDate);
  await expect(page.getByLabel('Arrival time')).toHaveValue(values.arrivalTime);
  await expect(page.getByLabel('Number of travelers')).toHaveValue(values.numOfGuests);
  await expect(page.getByLabel('Comments')).toHaveValue(values.comments);
});

for (const [name, reply] of [
  ['a server error', { status: 500, body: '' }],
  ['a network failure', 'network-error'],
] as const) {
  test(`${name} is shown as not confirmed, never as success`, async ({ page, api, guest }) => {
    api.reply(reply);
    await signIn(page, guest);
    await fillForm(page);
    await review(page);
    await confirmButton(page).click();
    await expect(heading(page, NOT_CONFIRMED)).toBeVisible();
    await expect(heading(page, 'Flight details received')).toHaveCount(0);
    expect(api.requests).toHaveLength(1);
  });
}

test('double clicks and repeated presses while sending send one request', async ({
  page,
  api,
  guest,
}) => {
  api.reply('hold');
  await signIn(page, guest);
  await fillForm(page);
  await review(page);
  await confirmButton(page).dblclick();
  const sending = page.getByRole('button', { name: 'Sending…' });
  await expect(sending).toBeVisible();
  await sending.click({ force: true }); // force: it is aria-disabled, which Playwright would wait on
  await sending.press('Enter');
  await expect.poll(() => api.requests.length).toBe(1);

  await api.release(200, 'true');
  await expect(heading(page, 'Flight details received')).toBeVisible();
  expect(api.requests).toHaveLength(1);
});

test('a refresh while sending asks first, then shows "not confirmed" and sends nothing more', async ({
  page,
  api,
  guest,
}) => {
  api.reply('hold');
  await signIn(page, guest);
  await fillForm(page);
  await review(page);
  await confirmButton(page).click();
  await expect.poll(() => api.requests.length).toBe(1);

  const prompts: string[] = [];
  page.on('dialog', (dialog) => {
    prompts.push(dialog.type());
    void dialog.accept(); // the guest chooses to leave
  });
  await page.reload();
  await expect(heading(page, NOT_CONFIRMED)).toBeVisible();
  expect(prompts).toEqual(['beforeunload']);
  await api.release(200, 'true'); // the abandoned request; the page no longer waits for it
  expect(api.requests).toHaveLength(1);
});

test("a second guest in the same tab sees none of the first guest's details or result", async ({
  page,
  guest,
}) => {
  await signIn(page, guest);
  await fillForm(page);
  await review(page);
  await confirmButton(page).click();
  await expect(heading(page, 'Flight details received')).toBeVisible();

  await signOutButton(page).click();
  await expect(heading(page, 'Share your arrival details')).toBeVisible();
  await signIn(page, await createGuest());
  for (const label of ['Flight number', 'Arrival date', 'Number of travelers', 'Comments'])
    await expect(page.getByLabel(label)).toHaveValue('');
  await expect(page.getByLabel('Airline', { exact: true })).toHaveValue('');
  const appKeys = await page.evaluate(() =>
    Object.keys(sessionStorage).filter((key) => key.startsWith('fap.')),
  );
  expect(appKeys).toEqual([]); // the first guest's submission marker is gone
  await page.reload();
  await expect(heading(page, 'Your arrival flight')).toBeVisible(); // not "Already submitted"
});

test('airline suggestions: an exact code first, then pick with the keyboard without submitting', async ({
  page,
  guest,
}) => {
  await signIn(page, guest);
  const airline = page.getByLabel('Airline', { exact: true });
  const options = page.getByRole('listbox', { name: 'Airline suggestions' }).getByRole('option');
  await airline.pressSequentially('aa');
  await expect(options).toHaveText(['American Airlines, code AA']);

  await airline.fill('');
  await airline.pressSequentially('del');
  await airline.press('ArrowDown');
  await airline.press('Enter');
  await expect(airline).toHaveValue('Delta Air Lines');
  await expect(options).toHaveCount(0);
  await expect(airline).toBeFocused();
  await expect(heading(page, 'Your arrival flight')).toBeVisible(); // Enter did not submit the form
  await expect(page.getByRole('heading', { name: 'There is a problem' })).toHaveCount(0);
});

test('airline suggestions: a highlighted suggestion is never picked without an arrow key', async ({
  page,
  guest,
}) => {
  await signIn(page, guest);
  const airline = page.getByLabel('Airline', { exact: true });
  const list = page.getByRole('listbox', { name: 'Airline suggestions' });
  await airline.pressSequentially('am');
  await expect(list.getByRole('option').first()).toHaveText('Aeroméxico, code AM'); // code match kept
  await expect(airline).not.toHaveAttribute('aria-activedescendant');

  await airline.press('Enter'); // nothing chosen: the list closes, the text stays
  await expect(list).toHaveCount(0);
  await expect(airline).toHaveValue('am');
  await expect(page.getByRole('heading', { name: 'There is a problem' })).toHaveCount(0);

  await airline.pressSequentially('e'); // "ame": American Airlines only
  await airline.press('ArrowDown');
  await expect(airline).toHaveAttribute('aria-activedescendant', /.+/);
  await airline.press('Enter');
  await expect(airline).toHaveValue('American Airlines');
});

test('typing the moment sign-in appears after sign-out is kept, not cleared', async ({
  page,
  guest,
}) => {
  await signIn(page, guest);
  await signOutButton(page).click();
  await expect(heading(page, 'Share your arrival details')).toBeVisible();
  // At once, as fast automation or a password manager's autofill would: no wait for the page.
  await page.getByLabel('Email').pressSequentially(guest.email);
  await page.getByLabel('Password', { exact: true }).pressSequentially(guest.password);
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Your arrival flight')).toBeVisible();
});

test('sign-out with entries asks first: Stay signed in has focus, Escape keeps everything', async ({
  page,
  guest,
}) => {
  await signIn(page, guest);
  await page.getByLabel('Flight number').fill('DL 123');
  const dialog = page.getByRole('dialog', { name: 'Sign out?' });

  await signOutButton(page).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Stay signed in' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel('Flight number')).toHaveValue('DL 123');
  await expect(signOutButton(page)).toBeFocused(); // back where the guest was

  await signOutButton(page).click();
  await dialog.getByRole('button', { name: 'Sign out' }).click();
  await expect(heading(page, 'Share your arrival details')).toBeVisible();
  await expect(dialog).toBeHidden();
});

test('after sign-in, focus starts on the page heading', async ({ page, guest }) => {
  await signIn(page, guest);
  await expect(heading(page, 'Your arrival flight')).toBeFocused();
});

test('fixing errors does not move the fields, and no fixed error stays on screen', async ({
  page,
  guest,
}) => {
  await signIn(page, guest);
  await page.getByRole('button', { name: 'Review flight details' }).click();
  const top = (label: string) =>
    page.getByLabel(label, { exact: true }).evaluate((el) => el.getBoundingClientRect().top);
  const values = details();
  const fixes = [
    ['Enter the airline', 'Airline', UNLISTED_AIRLINE],
    ['Enter your flight number', 'Flight number', 'Flight DL 123'], // the label is dropped
    ['Enter your arrival date', 'Arrival date', values.arrivalDate],
    ['Enter your arrival time', 'Arrival time', values.arrivalTime],
    ['Enter the number of travelers', 'Number of travelers', values.numOfGuests],
  ] as const;
  for (const [message, label, value] of fixes) {
    await page.getByRole('link', { name: message }).click();
    const before = await top(label);
    await page.getByLabel(label, { exact: true }).fill(value);
    if (label === 'Airline') await page.keyboard.press('Escape');
    await expect(page.getByRole('link', { name: message })).toHaveCount(0); // gone at once
    expect(Math.abs((await top(label)) - before), label).toBeLessThan(1);
  }
  await expect(page.getByRole('heading', { name: 'There is a problem' })).toHaveCount(0);
  await expect(page.getByText('Select Review flight details to check them.')).toBeVisible();
  expect(await summarySpare(page), 'held space given back').toBe(0); // scrolled: done in place
  await review(page);
  await expect(page.getByRole('definition').filter({ hasText: /^\s*DL 123\s*$/ })).toBeVisible();
});

test('the last error fixed near the top keeps the space blank, so that field does not move', async ({
  page,
  guest,
}) => {
  await signIn(page, guest);
  await fillForm(page);
  await page.getByLabel('Airline', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Review flight details' }).click(); // only the airline is missing
  await page.getByRole('link', { name: 'Enter the airline' }).click();
  const airline = page.getByLabel('Airline', { exact: true });
  const before = await airline.evaluate((el) => el.getBoundingClientRect().top);
  await airline.fill(UNLISTED_AIRLINE);
  await expect(page.getByText('Select Review flight details to check them.')).toBeVisible();
  expect(await airline.evaluate((el) => el.getBoundingClientRect().top)).toBeCloseTo(before, 0);
  expect(await summarySpare(page), 'held space kept').toBeGreaterThan(0);
});

test('browser Back from review keeps every entry; Forward returns to review; a refresh there shows the form', async ({
  page,
  guest,
}) => {
  await signIn(page, guest);
  await fillForm(page);
  await review(page);
  await expect(page).toHaveURL(/\/flight\?step=review$/);

  await page.goBack();
  await expect(heading(page, 'Your arrival flight')).toBeFocused();
  await expect(page.getByLabel('Flight number')).toHaveValue(details().flightNumber);
  await expect(page.getByLabel('Comments')).toHaveValue(details().comments);

  await page.goForward();
  await expect(heading(page, 'Review your flight details')).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: /^\s*DL 123\s*$/ })).toBeVisible();

  await page.reload(); // nothing to review after a reload: the form, and the step leaves the address
  await expect(heading(page, 'Your arrival flight')).toBeVisible();
  await expect(page).toHaveURL(/\/flight$/);
});

test('Change flight number: back to that field with everything kept, then review shows the new value', async ({
  page,
  guest,
}) => {
  await signIn(page, guest);
  await fillForm(page);
  await review(page);
  await page.getByRole('button', { name: 'Change flight number' }).click();
  const flightNumber = page.getByLabel('Flight number');
  await expect(flightNumber).toBeFocused();
  await expect(page.getByLabel('Arrival time')).toHaveValue(details().arrivalTime);
  await flightNumber.fill('DL 456');
  await review(page);
  await expect(page.getByRole('definition').filter({ hasText: /^\s*DL 456\s*$/ })).toBeVisible();
});

test('Back while sending changes nothing; after success, Back and Forward never offer sending again', async ({
  page,
  api,
  guest,
}) => {
  api.reply('hold');
  await signIn(page, guest);
  await fillForm(page);
  await review(page);
  await confirmButton(page).click();
  await expect.poll(() => api.requests.length).toBe(1);

  await page.goBack();
  await expect(page.getByRole('button', { name: 'Sending…' })).toBeVisible();
  await api.release(200, 'true');
  await expect(heading(page, 'Flight details received')).toBeVisible();

  await page.goForward();
  await expect(heading(page, 'Flight details received')).toBeVisible();
  await page.goBack();
  await expect(heading(page, 'Flight details received')).toBeVisible();
  await expect(confirmButton(page)).toHaveCount(0);
  expect(api.requests).toHaveLength(1);
});
