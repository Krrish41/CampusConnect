# CampusConnect

A front-end prototype for campus events. Students choose a seat in a 3D hall, hold a ticket with a QR code and go through the door with it. Admins plan the events, check the tickets and watch the hall fill up. It is built with React and has no server: the students and events are made up, and everything you change stays in your browser.

**Try it:** https://campusconnect-tickets.vercel.app/

Click **Log in** and choose **Student** or **Admin**. You can also type the demo logins:

| Role | Email | Password | Starts at |
| --- | --- | --- | --- |
| Student | `student@example.com` | `student-demo` | My tickets |
| Admin | `admin@example.com` | `admin-demo` | Manage events |

![First page: the words Take a ticket beside a wall of coloured event tickets](docs/ticket-wall.jpg)

The picture on each ticket is the seating plan of that event. Every dot is one seat, and the shiny ones are taken. The same plan is the hall in 3D: one chair per dot, one figure per guest.

![Event page: a hall with a stage, rows of chairs and coloured figures, and the choice of a seat beside it](docs/hall.jpg)

## What it does

For students:

- Search the coming events or show only those with free seats, and open a poster to see its hall
- Choose a free seat in the hall or with the arrows, and look at the stage from there
- Taking the seat prints the ticket. If you are not logged in yet, you get the seat right after the login. It turns over to a large QR code, has a six-character code to copy, and can be cancelled until the event starts
- On the day of the event, drag the ticket to the reader at the door, or press the button. The reader keeps the stub, the door opens, and you walk to your seat
- A certificate for past events, to print or save as PDF, if the student was checked in

![My tickets: a large ticket with its seat and QR code, and what to do next](docs/my-tickets.jpg)

![The door: a ticket on the left, two closed door leaves with round windows, and the reader on the right](docs/door.jpg)

For admins:

- A calendar with all events. Add, edit and delete the coming ones, and close or open the registration
- A guest list for each event. Gold seats wait for their guest, and whoever is checked in sits down
- Check-in with the camera, by ticket code or by name, from the day of the event
- For past events, how many of the registered students came

It works with the keyboard and on a phone 360 pixels wide. If the system asks for reduced motion, nothing moves. Without WebGL, the flat seating plan takes the place of the hall.

The sample events lie around today's date and move along with the calendar until you change something. **Reset sample data** at the bottom of every page puts them back.

## Run it

You need Node.js 22 or newer.

```bash
git clone https://github.com/Krrish41/CampusConnect.git
cd CampusConnect
npm ci
npm run dev
```

Open http://localhost:5173/.

## How the code is organised

[rules.js](src/rules.js) holds what students and admins may do, as plain functions that take the data and return new data or refuse with a message. It knows nothing about React or the browser, so the tests call it directly. [store.js](src/store.js) keeps the result in `localStorage`, and [sample-data.js](src/sample-data.js) makes the students, events and tickets.

[ticket-art.js](src/ticket-art.js) calculates where each seat is. The tickets draw the result as dots, and [hall.js](src/hall/hall.js) builds the room from it in WebGL 2, without a 3D library. On a ticket, events with more than 400 seats get 400 dots with the same share of taken ones. [fit-title.js](src/fit-title.js) picks the size and width of the letters that make a title fill its ticket, and measures the longest word of a page title, so that the letters get smaller before a word breaks.

The things on the posters are rendered in Blender, each from 15 sides. [render-posters.py](scripts/render-posters.py) builds and renders them.

The camera check-in reads the picture with [jsQR](https://github.com/cozmo/jsQR) inside the browser. No picture leaves the device.

## Tests

```bash
npm test                          # rules, sample data and QR codes
npx playwright install chromium
npm run test:e2e                  # the site in a browser, computer and phone size
```

GitHub Actions runs both on every push to `main`. Vercel builds and publishes the site, and [vercel.json](vercel.json) holds its settings. The browser tests run with the same security headers.

## Limits

- No server. Two people on two computers don't see each other's changes.
- The login shows the two roles and protects nothing. Both passwords are public.
- The door that students go through is a picture. It checks the ticket against the sample data, and no real reader is behind it.
- It sends no emails, and the certificates are samples.

## License

[MIT](LICENSE). The fonts [Anybody](https://github.com/Etcetera-Type-Co/Anybody) and [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next) are under the SIL Open Font License 1.1.
