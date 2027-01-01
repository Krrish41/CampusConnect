import assert from 'node:assert/strict';
import test from 'node:test';
import jsQR from 'jsqr';
import { shareIn } from '../src/motion.js';
import { qrPath } from '../src/qr.js';
import {
  cancelTicket, checkIn, dateOf, deleteEvent, findEvent, hasCertificate, register, saveEvent, setOpen, setPresent,
  hasFreeSeats, ticketFor, ticketsOf,
} from '../src/rules.js';
import { createSampleData } from '../src/sample-data.js';
import { seatPlan } from '../src/ticket-art.js';

const NOW = new Date(2027, 2, 10, 12, 0);
const byTitle = (data, title) => data.events.find((e) => e.title === title);
const sample = () => createSampleData(NOW);
const FORM = { title: 'Chess Night', venue: 'Library', date: '2027-03-12', time: '18:00', capacity: '2' };
const withEvent = (form = {}) => {
  const data = saveEvent(sample(), undefined, { ...FORM, ...form }, NOW);
  return { data, id: data.events.at(-1).id };
};

test('a student gets one seat, and none once the event is full', () => {
  const { data, id } = withEvent();
  const one = register(data, id, 's1', undefined, NOW);
  assert.throws(() => register(one, id, 's1', undefined, NOW), /already registered/);
  const two = register(one, id, 's2', undefined, NOW);
  assert.throws(() => register(two, id, 's3', undefined, NOW), /seats of this event are taken/);
  assert.equal(ticketsOf(cancelTicket(two, ticketFor(two, id, 's1').code, NOW), id).length, 1);
});

test('a student can choose a free seat, and a smaller hall moves the guests whose seats are gone', () => {
  const { data, id } = withEvent({ capacity: '9' });
  const one = register(data, id, 's1', 7, NOW);
  assert.equal(ticketFor(one, id, 's1').seat, 7);
  assert.throws(() => register(one, id, 's2', 7, NOW), /Seat 7 is taken/);
  assert.throws(() => register(one, id, 's2', 10, NOW), /Seat 10 is taken/);
  const two = register(one, id, 's2', undefined, NOW);
  assert.equal(ticketFor(two, id, 's2').seat, 1);
  const small = saveEvent(two, id, { ...FORM, capacity: '2' }, NOW);
  assert.deepEqual(ticketsOf(small, id).map((t) => t.seat).sort(), [1, 2]);
});

test('nobody can register when registration is closed or the event has started', () => {
  const { data, id } = withEvent();
  assert.throws(() => register(setOpen(data, id, false, NOW), id, 's1', undefined, NOW), /closed/);
  assert.throws(() => register(data, id, 's1', undefined, new Date(2027, 2, 12, 18, 0)), /already started/);
  assert.doesNotThrow(() => register(data, id, 's1', undefined, new Date(2027, 2, 12, 17, 59)));
});

test('full, closed and started events have no free seats', () => {
  const data = sample();
  const free = data.events.filter((e) => hasFreeSeats(data, e, NOW)).map((e) => e.title);
  assert.ok(free.includes('Spring Hackathon'));
  for (const title of ['Photography Club Exhibition', 'Robotics Workshop', 'Annual Cultural Fest']) assert.ok(!free.includes(title), title);
});

test('check-in takes the code of this event, on the day, once', () => {
  const start = withEvent();
  const data = register(start.data, start.id, 's1', undefined, NOW);
  const { code } = ticketFor(data, start.id, 's1');
  const day = new Date(2027, 2, 12, 9, 0);

  assert.throws(() => checkIn(data, start.id, code, NOW), /opens on/);
  assert.throws(() => checkIn(data, start.id, 'NOCODE', day), /no ticket with the code NOCODE/);
  assert.throws(() => checkIn(data, start.id, ' ', day), /Type the code/);
  const other = ticketsOf(data, byTitle(data, 'Spring Hackathon').id)[0].code;
  assert.throws(() => checkIn(data, start.id, other, day), /is for Spring Hackathon/);

  const checkedIn = checkIn(data, start.id, ` ${code.toLowerCase()} `, day);
  assert.equal(ticketFor(checkedIn, start.id, 's1').present, true);
  assert.throws(() => checkIn(checkedIn, start.id, code, day), /already checked in/);
  assert.throws(() => cancelTicket(checkedIn, code, day), /already checked in/);
});

test('a certificate needs the check-in and the start of the event', () => {
  const start = withEvent();
  const data = register(start.data, start.id, 's1', undefined, NOW);
  const ticket = ticketFor(data, start.id, 's1');
  const present = ticketFor(setPresent(data, ticket.code, true), start.id, 's1');
  const after = new Date(2027, 2, 12, 18, 0);
  assert.equal(hasCertificate(data, ticket, after), false);
  assert.equal(hasCertificate(data, present, NOW), false);
  assert.equal(hasCertificate(data, present, after), true);
});

test('an event needs a title, a place, a future start and a sensible number of seats', () => {
  const wrong = [{ title: ' ' }, { venue: '' }, { date: '' }, { date: '2027-02-10' }, { time: '' }, { capacity: '0' }, { capacity: '2.5' }, { capacity: 'x' }, { capacity: '5001' }];
  for (const changes of wrong) assert.throws(() => withEvent(changes), { name: 'Error' }, JSON.stringify(changes));
});

test('an event can’t shrink below its registrations, and a past one stays as it was', () => {
  const data = sample();
  const full = byTitle(data, 'Photography Club Exhibition');
  assert.throws(() => saveEvent(data, full.id, { ...FORM, capacity: '11' }, NOW), /at least 12 seats/);
  assert.equal(findEvent(saveEvent(data, full.id, { ...full, capacity: '12' }, NOW), full.id).capacity, 12);

  const past = byTitle(data, 'Annual Cultural Fest');
  assert.throws(() => saveEvent(data, past.id, FORM, NOW), /started/);
  assert.throws(() => deleteEvent(data, past.id, NOW), /started/);
  assert.throws(() => setOpen(data, past.id, false, NOW), /started/);
});

test('deleting an event deletes its tickets and no others', () => {
  const data = sample();
  const event = byTitle(data, 'Spring Hackathon');
  const next = deleteEvent(data, event.id, NOW);
  assert.equal(next.tickets.length, data.tickets.length - 38);
  assert.equal(findEvent(next, event.id), undefined);
});

test('the sample data fits any day of the year', () => {
  for (const now of [NOW, new Date(2026, 11, 31, 23, 59), new Date(2028, 1, 29, 0, 0)]) {
    const data = createSampleData(now);
    assert.ok(data.events.some((e) => e.date === dateOf(now)), 'no event today');
    assert.equal(new Set(data.tickets.map((t) => t.code)).size, data.tickets.length);
    for (const event of data.events) {
      const tickets = ticketsOf(data, event.id);
      assert.ok(tickets.length > 0 && tickets.length <= event.capacity, event.title);
      assert.equal(new Set(tickets.map((t) => t.studentId)).size, tickets.length, `${event.title} has a student twice`);
      assert.equal(new Set(tickets.map((t) => t.seat)).size, tickets.length, `${event.title} has a seat twice`);
      assert.ok(tickets.every((t) => t.seat >= 1 && t.seat <= event.capacity));
    }
  }
});

test('a QR reader gets the ticket code back', () => {
  const { width, path } = qrPath('K7MP3X');
  const scale = 4;
  const pixels = new Uint8ClampedArray((width * scale) ** 2 * 4).fill(255);
  for (const [, x, y] of path.matchAll(/M(\d+) (\d+)/g)) {
    for (let dy = 0; dy < scale; dy++) {
      for (let dx = 0; dx < scale; dx++) {
        const i = ((Number(y) * scale + dy) * width * scale + Number(x) * scale + dx) * 4;
        pixels.fill(0, i, i + 3);
      }
    }
  }
  assert.equal(jsQR(pixels, width * scale, width * scale)?.data, 'K7MP3X');
});

test('the picture on a ticket has one dot per seat, and one shiny dot per ticket', () => {
  const dots = (path) => path.match(/M/g)?.length ?? 0;
  for (const [id, capacity, taken] of [['1', 1, 0], ['2', 12, 12], ['3', 120, 38], ['4', 250, 39], ['5', 400, 1]]) {
    const tickets = Array.from({ length: taken }, (_, i) => ({ seat: i + 1 }));
    const { free, mask } = seatPlan({ id, capacity }, tickets);
    assert.equal(dots(decodeURIComponent(mask)), taken);
    assert.equal(dots(free), capacity - taken);
  }
  // Large halls: 400 dots with the same share of taken ones.
  const { free, mask } = seatPlan({ id: '6', capacity: 5000 }, Array.from({ length: 2500 }, (_, i) => ({ seat: i + 1 })));
  assert.deepEqual([dots(free), dots(decodeURIComponent(mask))], [200, 200]);
});

test('a movement takes the same time with 60 and with 360 pictures a second', () => {
  const after = (pictures, rate) => {
    let place = 0;
    for (let i = 0; i < pictures; i++) place += (1 - place) * shareIn(1000 / rate, 0.12);
    return place;
  };
  assert.ok(Math.abs(after(1, 60) - 0.12) < 1e-9);
  assert.ok(Math.abs(after(12, 60) - after(72, 360)) < 1e-9);
  assert.equal(shareIn(-3, 0.12), 0);
});
