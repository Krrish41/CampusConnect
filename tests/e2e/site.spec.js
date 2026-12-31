import { expect, test as base } from '@playwright/test';
import { DEMO_LOGINS } from '../../src/sample-data.js';

const noon = new Date();
noon.setHours(12, 0, 0, 0);

// It is always noon, so that the event of today has not started. A console error fails the test.
const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    await page.clock.setFixedTime(noon);
    await use(page);
    expect(errors).toEqual([]);
  },
});

async function logIn(page, role) {
  await page.goto('#/login');
  await page.getByLabel('Email').fill(DEMO_LOGINS[role].email);
  await page.getByLabel('Password').fill(DEMO_LOGINS[role].password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText(DEMO_LOGINS[role].name)).toBeVisible();
}
const logOut = (page) => page.getByRole('button', { name: 'Log out' }).click();
const eventRow = (page, title) => page.getByRole('listitem').filter({ hasText: title });

test('a student registers, the admin checks the ticket in, and the certificate follows the event', async ({ page, context }) => {
  await logIn(page, 'admin');
  await page.getByRole('button', { name: 'Add event' }).click();
  await page.getByLabel('Title').fill('Chess Night');
  await page.getByLabel('Place').fill('Library');
  await page.getByLabel('Date').fill(await page.evaluate(() => new Date().toLocaleDateString('en-CA')));
  await page.getByLabel('Start').fill('20:00');
  await page.getByLabel('Seats').fill('1');
  await page.getByRole('button', { name: 'Save event' }).click();
  await expect(eventRow(page, 'Chess Night')).toContainText('0 of 1 seats taken');
  await logOut(page);

  await logIn(page, 'student');
  await page.getByRole('button', { name: 'Register for Chess Night' }).click();
  await expect(page.getByRole('status')).toContainText('You have a seat at Chess Night');
  await page.reload();
  await expect(eventRow(page, 'Chess Night')).toContainText('1 of 1 seats taken');
  await page.getByRole('link', { name: 'My tickets' }).click();
  const code = await eventRow(page, 'Chess Night').locator('.ticket-code').innerText();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: `Copy: ticket code ${code}` }).click();
  await expect(page.getByRole('button', { name: `Copied: ticket code ${code}` })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  await logOut(page);

  await logIn(page, 'admin');
  await page.getByRole('link', { name: 'Guest list of Chess Night' }).click();
  await page.getByLabel('Ticket code').fill('WRONG2');
  await page.getByRole('button', { name: 'Check in', exact: true }).first().click();
  await expect(page.getByRole('status')).toHaveText('There is no ticket with the code WRONG2.');
  await page.getByLabel('Ticket code').fill(code.toLowerCase());
  await page.getByLabel('Ticket code').press('Enter');
  await expect(page.getByRole('status')).toHaveText('Alex Student is checked in.');
  await expect(page.getByText('1 of 1', { exact: true })).toBeVisible();
  await logOut(page);

  await page.clock.setFixedTime(new Date(noon.getTime() + 9 * 3600000));
  await logIn(page, 'student');
  await page.getByRole('link', { name: 'My tickets' }).click();
  await page.getByRole('link', { name: 'Open certificate for Chess Night' }).click();
  await expect(page.getByRole('article')).toContainText('Alex Student');
  await expect(page.getByRole('article')).toContainText('Chess Night');
});

test('the login is checked, and each role sees only its own pages', async ({ page }) => {
  await page.goto('#/manage');
  await expect(page.getByText('This page is for admins.')).toBeVisible();
  await page.getByLabel('Email').fill(DEMO_LOGINS.admin.email);
  await page.getByLabel('Password').fill('something');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert')).toHaveText('Email or password is wrong.');
  await page.getByRole('button', { name: 'Fill in student' }).click();
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText('Alex Student', { exact: true })).toBeVisible();
  await page.goto('#/manage');
  await expect(page.getByText('This page is for admins.')).toBeVisible();
});

test('a ticket can be cancelled, and the sample data can be put back', async ({ page }) => {
  await logIn(page, 'student');
  await page.goto('#/tickets');
  const cancel = page.getByRole('button', { name: 'Cancel ticket for Open Source Sprint' });
  await cancel.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel ticket' }).click();
  await expect(cancel).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset sample data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset sample data' }).click();
  await expect(cancel).toBeVisible();
});

test('a booking prints the ticket, and the page behind it stays usable', async ({ page }) => {
  await logIn(page, 'student');
  await page.getByRole('button', { name: 'Register for Spring Hackathon' }).click();
  const printed = page.getByRole('complementary', { name: 'Your new ticket' });
  await expect(printed).toContainText('Spring Hackathon');
  await expect(printed).toContainText('Alex Student');
  await printed.getByRole('button', { name: 'Close' }).click();
  await expect(printed).toHaveCount(0);
  await expect(eventRow(page, 'Spring Hackathon').getByRole('link', { name: 'Open my ticket' })).toBeVisible();
});

test('pulling the stub off checks the ticket in, a short pull does not', async ({ page }) => {
  await logIn(page, 'student');
  await page.goto('#/tickets');
  const ticket = eventRow(page, 'Open Source Sprint');
  const stub = ticket.locator('.ticket-stub');
  await stub.scrollIntoViewIfNeeded();
  const pull = async (far) => {
    const box = await stub.boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + far, y + 10, { steps: 6 });
    await page.mouse.up();
  };
  await pull(30);
  await expect(ticket).toContainText('At the door, pull the stub off');
  await pull(130);
  await expect(ticket).toContainText('You are checked in.');
  // The ticket for next week has no stub to pull yet.
  await expect(eventRow(page, 'AI and Ethics Symposium').getByRole('button', { name: /Tear off/ })).toHaveCount(0);
});

test('with reduced motion nothing moves, and the stub comes off with the keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('');
  await expect(page.locator('.wall-plane.ready')).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await logIn(page, 'student');
  await page.goto('#/tickets');
  await page.getByRole('button', { name: 'Tear off the stub for Open Source Sprint' }).press('Enter');
  await expect(eventRow(page, 'Open Source Sprint')).toContainText('You are checked in.');
});

test('a click on a ticket in the wall leads to its event', async ({ page }) => {
  await page.goto('');
  await expect(eventRow(page, 'E-Sports Tournament')).not.toBeInViewport();
  await page.locator('.wall-ticket', { hasText: 'E-Sports' }).first().dispatchEvent('click');
  await expect(eventRow(page, 'E-Sports Tournament')).toBeInViewport();
});

test('admins edit, close and delete an event', async ({ page }) => {
  await logIn(page, 'admin');
  await page.getByRole('button', { name: 'Edit Spring Hackathon' }).click();
  await page.getByLabel('Seats').fill('5');
  await page.getByRole('button', { name: 'Save event' }).click();
  await expect(page.getByRole('alert')).toContainText('at least 38 seats');
  await page.getByLabel('Seats').fill('45');
  await page.getByRole('button', { name: 'Save event' }).click();
  await expect(eventRow(page, 'Spring Hackathon')).toContainText('38 of 45 seats taken');
  await page.getByRole('button', { name: 'Close registration for Spring Hackathon' }).click();
  await expect(eventRow(page, 'Spring Hackathon')).toContainText('Registration is closed');
  await page.getByRole('button', { name: 'Delete Spring Hackathon' }).click();
  await page.getByRole('button', { name: 'Delete event' }).click();
  await expect(eventRow(page, 'Spring Hackathon')).toHaveCount(0);
});

test('dialogs work with the keyboard', async ({ page }) => {
  await logIn(page, 'admin');
  const add = page.getByRole('button', { name: 'Add event' });
  await add.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Title')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(add).toBeFocused();
});

test('sample data that nobody changed moves along with the calendar', async ({ page }) => {
  await logIn(page, 'student');
  await page.clock.setFixedTime(new Date(noon.getTime() + 60 * 86400000));
  await page.goto('#/tickets');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Open Source Sprint' })).toBeVisible();
});

test('every page fits the screen, says that it is a prototype and has targets large enough to tap', async ({ page }) => {
  const visit = async (paths) => {
    for (const path of paths) {
      await page.goto(`#/${path}`);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByText('Prototype with made-up students and events.')).toBeVisible();
      const tooWide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(tooWide, `#/${path} is ${tooWide} px too wide`).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('a, button, input, select, textarea')]
          .filter((el) => el.tagName !== 'A' || ![...el.parentElement.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.data.trim()))
          .map((el) => (['checkbox', 'radio'].includes(el.type) ? el.closest('label') : el))
          .filter((el) => el.getClientRects().length && (el.offsetWidth < 44 || el.offsetHeight < 44))
          .map((el) => `${el.innerText || el.name} ${el.offsetWidth}x${el.offsetHeight}`)
      );
      expect(small, `#/${path} has targets under 44 px`).toEqual([]);
    }
  };
  await visit(['', '?search=zzz', 'login', 'nothing']);
  await logIn(page, 'student');
  await visit(['tickets']);
  await logOut(page);
  await logIn(page, 'admin');
  await visit(['manage', 'manage?show=past', 'manage/5', 'manage/99']);
});
