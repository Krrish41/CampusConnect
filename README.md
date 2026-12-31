# CampusConnect

A front-end prototype for campus events. Students register and get a ticket with a QR code, admins manage the events and check the tickets at the door. It is built with React and has no server: the students and events are made up, and everything you change stays in your browser.

**Try it:** https://krrish41.github.io/CampusConnect/

Click **Log in**, choose **Fill in student** or **Fill in admin**, and press **Log in**.

| Role | Email | Password | What you see |
| --- | --- | --- | --- |
| Student | `student@example.com` | `student-demo` | Events, My tickets |
| Admin | `admin@example.com` | `admin-demo` | Events, Manage events |

![Manage events page with seven coming events, their seats and the actions for each](docs/manage-events.png)

## What it does

For students:

- Search the coming events by title or place and see how many seats are taken
- Register, unless the event is full, closed or has started
- Tickets with a QR code and a six-character code to copy. They can be cancelled until the event starts
- A certificate for past events, to print or save as PDF, if the student was checked in

For admins:

- Add, edit and delete coming events, and close or open the registration
- A guest list for each event, with check-in by ticket code or by name from the day of the event
- For past events, how many of the registered students came

It works with the keyboard and on a phone 360 pixels wide.

![My tickets page with three QR codes and the certificates of past events](docs/my-tickets.png)

The sample events lie around today's date and move along with the calendar until you change something. **Reset sample data** at the top puts them back.

## Run it

You need Node.js 22 or newer.

```bash
git clone https://github.com/Krrish41/CampusConnect.git
cd CampusConnect
npm ci
npm run dev
```

Open http://localhost:5173/CampusConnect/.

## How it works

[rules.js](src/rules.js) holds what students and admins may do, as plain functions that take the data and return new data or refuse with a message. It knows nothing about React or the browser, so the tests call it directly. [store.js](src/store.js) keeps the result in `localStorage`, and [sample-data.js](src/sample-data.js) makes the students, events and tickets.

## Tests

```bash
npm test                          # rules, sample data and QR codes
npx playwright install chromium
npm run test:e2e                  # the site in a browser, computer and phone size
```

GitHub Actions runs both on every push to `main` and publishes the site if they pass.

## Limits

- No server. Two people on two computers don't see each other's changes.
- The login shows the two roles and protects nothing. Both passwords are public.
- The page doesn't scan QR codes. The admin types in the ticket code or picks the name.
- It sends no emails, and the certificates are samples.

## License

[MIT](LICENSE)
