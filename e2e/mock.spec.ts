import {
  confirmButton,
  details,
  expect,
  fillForm,
  heading,
  review,
  signIn,
  test,
} from './fixtures';

// The uat build answers submissions with its mock; `?mock=` picks the answer and must survive the
// trip from form to review (it once fell off the address, so every test scenario looked like success).
test('?mock=reject: the rejection survives review, Back, Forward and a resend', async ({
  page,
  api,
  guest,
}) => {
  await signIn(page, guest);
  await page.goto('/flight?mock=reject');
  await expect(page.getByText('Demo mode: nothing you submit is sent.')).toBeVisible();
  await fillForm(page);
  await review(page);
  await expect(page).toHaveURL(/\?mock=reject&step=review$/);

  await page.goBack();
  await expect(heading(page, 'Your arrival flight')).toBeVisible();
  await expect(page).toHaveURL(/\?mock=reject$/);
  await page.goForward();
  await expect(heading(page, 'Review your flight details')).toBeVisible();

  await confirmButton(page).click();
  await expect(heading(page, 'Your details were not accepted')).toBeVisible();
  await page.getByRole('button', { name: 'Edit details' }).click();
  await expect(page.getByLabel('Flight number')).toHaveValue(details().flightNumber);
  await review(page);
  await confirmButton(page).click();
  await expect(heading(page, 'Your details were not accepted')).toBeVisible(); // still the mock's answer
  expect(api.requests).toHaveLength(0); // answered in the page: nothing reached the network
});

test('a reload on review keeps ?mock= and drops only the step', async ({ page, guest }) => {
  await signIn(page, guest);
  await page.goto('/flight?mock=reject');
  await fillForm(page);
  await review(page);
  await page.reload();
  await expect(heading(page, 'Your arrival flight')).toBeVisible();
  await expect(page).toHaveURL(/\/flight\?mock=reject$/);
});

test('without ?mock= the demo success says nothing was sent', async ({ page, guest }) => {
  await signIn(page, guest);
  await fillForm(page);
  await review(page);
  await confirmButton(page).click();
  await expect(heading(page, 'Flight details received')).toBeVisible();
  await expect(page.locator('.hero')).toContainText('Demo mode: nothing you submit is sent.');
});
