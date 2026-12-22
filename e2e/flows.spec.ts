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
  test,
} from './fixtures';

const NOT_CONFIRMED = "We couldn't confirm that your details were received.";

test('a signed-out visitor is sent to sign in', async ({ page }) => {
  await page.goto('/flight');
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(heading(page, 'Welcome! Let us know when you arrive')).toBeVisible();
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
  await expect(heading(page, "You're all set")).toBeVisible();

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
  await expect(page.getByLabel('Number of people')).toHaveValue(values.numOfGuests);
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
    await expect(heading(page, "You're all set")).toHaveCount(0);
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
  const sending = page.getByRole('button', { name: 'Submitting…' });
  await expect(sending).toBeVisible();
  await sending.click({ force: true }); // force: it is aria-disabled, which Playwright would wait on
  await sending.press('Enter');
  await expect.poll(() => api.requests.length).toBe(1);

  await api.release(200, 'true');
  await expect(heading(page, "You're all set")).toBeVisible();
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
  await expect(heading(page, "You're all set")).toBeVisible();

  await signOutButton(page).click();
  await expect(heading(page, 'Welcome! Let us know when you arrive')).toBeVisible();
  await signIn(page, await createGuest());
  for (const label of ['Flight number', 'Arrival date', 'Number of people', 'Comments'])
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
