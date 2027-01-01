import { expect, test as base } from '@playwright/test';
import { qrPath } from '../../src/qr.js';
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

const START = { student: '/tickets', admin: '/manage' };
const pass = (page, role) => page.getByRole('button', { name: `Log in as ${role}` });
async function logIn(page, role) {
  await page.goto('/login');
  await pass(page, role).click();
  await expect(page).toHaveURL(START[role]);
}
const logOut = async (page) => {
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
};
const item = (page, title) => page.getByRole('listitem').filter({ hasText: title });
const poster = (page, title) => page.locator('a.poster', { hasText: title });
const seats = (page) => page.getByRole('textbox', { name: 'Seats' });

test('a student takes a seat, the admin checks the ticket in, and the certificate follows the event', async ({ page, context }) => {
  test.slow();
  await logIn(page, 'admin');
  await page.getByRole('button', { name: 'Add event' }).click();
  await page.getByLabel('Title').fill('Chess Night');
  await page.getByLabel('Place').fill('Library');
  await page.getByRole('button', { name: /^Date/ }).click();
  await page.keyboard.press('Enter'); // today has the focus
  await page.getByRole('button', { name: /^Start/ }).click();
  await page.getByRole('group', { name: 'Hour' }).getByRole('button', { name: '20' }).click();
  await page.getByRole('group', { name: 'Minute' }).getByRole('button', { name: '00' }).click();
  await seats(page).fill('1');
  await page.getByRole('button', { name: 'Save event' }).click();
  await expect(item(page, 'Chess Night')).toContainText('0 of 1 seats taken');
  await logOut(page);

  await logIn(page, 'student');
  await page.getByRole('link', { name: 'Events', exact: true }).click();
  await poster(page, 'Chess').click();
  await page.getByRole('button', { name: 'Take seat 1' }).click();
  await expect(page.getByRole('status')).toHaveText('Seat 1 is yours.');
  await page.reload();
  await page.getByRole('link', { name: 'Open my ticket' }).click();
  const code = await page.locator('.ticket-code').innerText();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: `Copy: ticket code ${code}` }).click();
  await expect(page.getByRole('button', { name: `Copied: ticket code ${code}` })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  await logOut(page);

  await logIn(page, 'admin');
  await page.getByRole('link', { name: 'Guest list of Chess Night' }).click();
  await page.getByLabel('Ticket code').fill('WRONG2');
  await page.getByLabel('Ticket code').press('Enter');
  await expect(page.getByRole('status')).toHaveText('There is no ticket with the code WRONG2.');
  await page.getByLabel('Ticket code').fill(code.toLowerCase());
  await page.getByLabel('Ticket code').press('Enter');
  await expect(page.getByRole('status')).toHaveText('Alex Student is checked in. Seat 1.');
  await expect(page.getByText('1 of 1', { exact: true })).toBeVisible();
  await logOut(page);

  await page.clock.setFixedTime(new Date(noon.getTime() + 9 * 3600000));
  await logIn(page, 'student');
  await page.getByRole('link', { name: 'Open certificate for Chess Night' }).click();
  await expect(page.getByRole('article')).toContainText('Alex Student');
  await expect(page.getByRole('article')).toContainText('Chess Night');
});

test('the login is checked and leads to the page that asked for it', async ({ page }) => {
  await page.goto('/manage/5');
  await expect(page.getByText('This page is for admins.')).toBeVisible();
  await page.getByLabel('Email').fill(DEMO_LOGINS.admin.email);
  await page.getByLabel('Password').fill('something');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Email or password is wrong.');
  await page.getByLabel('Password').fill(DEMO_LOGINS.admin.password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL('/manage/5');
  await logOut(page);

  // The other role goes to its own first page.
  await page.goto('/manage');
  await pass(page, 'student').click();
  await expect(page).toHaveURL('/tickets');
  await page.goto('/manage');
  await expect(page.getByText('This page is for admins.')).toBeVisible();
  // Whoever is logged in does not see the login again.
  await page.goto('/');
  await page.goto('/login');
  await expect(page).toHaveURL('/tickets');
});

test('the chosen seat survives the login, and the new ticket is printed', async ({ page }) => {
  await page.goto('/');
  await poster(page, 'Hackathon').click();
  await page.getByRole('button', { name: 'Next free seat' }).click();
  await page.getByRole('button', { name: 'Next free seat' }).click();
  const seat = (await page.locator('output').innerText()).replace('Seat ', '');
  await page.getByRole('button', { name: `Log in and take seat ${seat}` }).click();
  await pass(page, 'student').click();
  await page.getByRole('button', { name: `Take seat ${seat}` }).click();
  const printed = page.getByRole('complementary', { name: 'Your new ticket' });
  await expect(printed).toContainText('Spring Hackathon');
  await expect(printed).toContainText(`Seat ${seat}`);
  await printed.getByRole('button', { name: 'Close' }).click();
  await expect(printed).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open my ticket' })).toBeVisible();
});

test('a click on a chair chooses the seat', async ({ page, isMobile }) => {
  test.skip(isMobile);
  await logIn(page, 'student');
  await page.goto('/events/9');
  await expect(page.locator('.hall canvas')).toBeVisible();
  const before = await page.locator('output').innerText();
  const box = await page.locator('.hall canvas').boundingBox();
  // Somewhere in the rows there is a free chair.
  await expect(async () => {
    for (const [x, y] of [[0.6, 0.7], [0.7, 0.68], [0.56, 0.62], [0.78, 0.6]]) {
      await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
      if ((await page.locator('output').innerText()) !== before) return;
    }
    throw new Error('no chair was hit');
  }).toPass();
  await expect(page).toHaveURL(/seat=\d+/);
});

test('a ticket turns over, can be cancelled, and the sample data can be put back', async ({ page }) => {
  await logIn(page, 'student');
  await page.getByRole('button', { name: 'Turn over to the large code' }).click();
  await expect(page.getByRole('img', { name: /QR code with the ticket code/ })).toBeVisible();
  await page.getByRole('button', { name: 'Turn the ticket back' }).click();
  const cancel = page.getByRole('button', { name: 'Cancel ticket for Open Source Sprint' });
  await cancel.click();
  await page.mouse.click(5, 5); // beside the dialog
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await cancel.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel ticket' }).click();
  await expect(cancel).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset sample data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset sample data' }).click();
  await expect(cancel).toBeVisible();
});

test('the door opens for a ticket that is dragged to the reader, and only on the day', async ({ page }) => {
  await logIn(page, 'student');
  await page.getByRole('link', { name: 'Go to the door' }).click();
  const ticket = page.locator('.carried');
  await ticket.scrollIntoViewIfNeeded();
  const [from, to] = [await ticket.boundingBox(), await page.locator('.reader').boundingBox()];
  const start = [from.x + from.width / 2, from.y + from.height / 2];
  await page.mouse.move(...start);
  await page.mouse.down();
  await page.mouse.move(start[0], start[1] - 20, { steps: 3 });
  await page.mouse.up();
  await expect(page.locator('.door-page.waiting')).toBeVisible();
  await page.mouse.move(...start);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByRole('heading', { name: /You are in\. Seat \d+\./ })).toBeVisible();
  await page.getByRole('link', { name: 'Back to my ticket' }).click();
  await expect(page.getByRole('heading', { name: 'You are in', exact: true })).toBeVisible();
  // The ticket for next week has no open door yet.
  await page.getByRole('button', { name: 'AI and Ethics Symposium' }).click();
  await expect(page.getByRole('link', { name: 'Go to the door' })).toHaveCount(0);
});

test('with reduced motion nothing moves, and the door works with the keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.wall-plane.ready')).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await logIn(page, 'student');
  await page.getByRole('link', { name: 'Go to the door' }).press('Enter');
  await page.getByRole('button', { name: 'Hold my ticket to the reader' }).press('Enter');
  await expect(page.getByRole('status')).toHaveText(/You are checked in\. Your seat is \d+\./);
});

test('the camera of the admin reads a ticket', async ({ page }) => {
  await logIn(page, 'admin');
  await page.goto('/manage/5');
  const code = await item(page, 'Alex Student').locator('code').innerText();
  const { width, path } = qrPath(code);
  // A drawn ticket takes the place of the camera picture.
  await page.evaluate(
    ([size, d]) => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const pen = canvas.getContext('2d');
      const draw = () => {
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.fillStyle = '#fff';
        pen.fillRect(0, 0, 640, 480);
        pen.setTransform(360 / size, 0, 0, 360 / size, 140, 60);
        pen.fillStyle = '#000';
        pen.fill(new Path2D(d));
      };
      draw();
      setInterval(draw, 100);
      navigator.mediaDevices.getUserMedia = async () => canvas.captureStream(10);
    },
    [width, path]
  );
  await page.getByRole('button', { name: 'Scan with the camera' }).click();
  await expect(page.getByText(/Alex Student is checked in\. Seat \d+\./)).toBeVisible();
  await page.getByRole('button', { name: 'Stop the camera' }).click();
  await expect(page.locator('video')).toHaveCount(0);
});

test('without WebGL the seating plan takes the place of the hall', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply: (target, self, args) => (args[0] === 'webgl2' ? null : Reflect.apply(target, self, args)),
    });
  });
  await page.goto('/events/9');
  await expect(page.locator('.hall > .seat-plan')).toBeVisible();
  await expect(page.getByRole('button', { name: /Log in and take seat/ })).toBeEnabled();
});

test('a click on a ticket in the wall leads to its event', async ({ page }) => {
  await page.goto('/');
  await page.locator('.wall-ticket', { hasText: 'E-Sports' }).first().dispatchEvent('click');
  await expect(page.getByRole('heading', { level: 1, name: 'E-Sports Tournament' })).toBeVisible();
});

test('a page that is opened by its address starts at the top', async ({ page }) => {
  await page.goto('/');
  await expect(poster(page, 'Hackathon')).toBeVisible();
  await page.evaluate(() => scrollTo(0, 900));
  await page.goto('/events/9');
  await expect(page.locator('h1')).toBeInViewport();
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('admins edit, close and delete an event', async ({ page }) => {
  await logIn(page, 'admin');
  await page.getByRole('button', { name: 'Edit Spring Hackathon' }).click();
  await seats(page).fill('5');
  await page.getByRole('button', { name: 'Save event' }).click();
  await expect(page.getByRole('alert')).toContainText('at least 38 seats');
  await seats(page).fill('35');
  await page.getByRole('button', { name: 'Seats: 10 more' }).click();
  await page.getByRole('button', { name: 'Save event' }).click();
  await expect(item(page, 'Spring Hackathon')).toContainText('38 of 45 seats taken');
  await page.getByRole('button', { name: 'Close registration for Spring Hackathon' }).click();
  await expect(item(page, 'Spring Hackathon')).toContainText('Registration is closed');
  await page.getByRole('button', { name: 'Delete Spring Hackathon' }).click();
  await page.getByRole('button', { name: 'Delete event' }).click();
  await expect(item(page, 'Spring Hackathon')).toHaveCount(0);
});

test('dialogs and the calendar work with the keyboard', async ({ page }) => {
  await logIn(page, 'admin');
  const add = page.getByRole('button', { name: 'Add event' });
  await add.press('Enter');
  await expect(page.getByLabel('Title')).toBeFocused();
  const date = page.getByRole('button', { name: /^Date/ });
  await date.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(date).toBeFocused();
  const chosen = new Date(noon.getFullYear(), noon.getMonth(), noon.getDate() + 8);
  await expect(date).toContainText(`${chosen.getDate()} ${chosen.toLocaleDateString('en-IN', { month: 'short' })}`);
  // Esc closes the calendar first and then the dialog.
  await date.press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog .calendar')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(add).toBeFocused();
});

test('sample data that nobody changed moves along with the calendar', async ({ page }) => {
  await logIn(page, 'student');
  await page.clock.setFixedTime(new Date(noon.getTime() + 60 * 86400000));
  await page.goto('/tickets');
  await expect(page.getByRole('heading', { name: 'Open Source Sprint' })).toBeVisible();
});

test('every page fits the screen, says that it is a prototype and has targets large enough to tap', async ({ page }) => {
  test.slow();
  const visit = async (paths) => {
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByText('A prototype with made-up students and events.')).toBeVisible();
      const tooWide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(tooWide, `${path} is ${tooWide} px too wide`).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('a, button, input, select, textarea')]
          .filter((el) => el.tagName !== 'A' || ![...el.parentElement.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.data.trim()))
          .map((el) => (['checkbox', 'radio'].includes(el.type) ? el.closest('label') : el))
          .filter((el) => el.getClientRects().length && (el.offsetWidth < 44 || el.offsetHeight < 44))
          .map((el) => `${el.innerText || el.ariaLabel || el.name} ${el.offsetWidth}x${el.offsetHeight}`)
      );
      expect(small, `${path} has targets under 44 px`).toEqual([]);
    }
  };
  await visit(['/', '/?search=zzz', '/events/9', '/login', '/nothing']);
  await logIn(page, 'student');
  const code = await page.locator('.ticket-code').innerText();
  await visit(['/tickets', `/tickets/${code}/door`]);
  await page.goto('/tickets');
  await page.getByRole('link', { name: /Open certificate/ }).first().click();
  await expect(page.getByRole('article')).toBeVisible();
  await visit([new URL(page.url()).pathname]);
  await logOut(page);
  await logIn(page, 'admin');
  await visit(['/manage', '/manage?show=past', '/manage/5', '/manage/99']);
});
