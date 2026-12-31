// What students and admins can do. Every function takes the data and returns new data,
// or throws a RuleError whose message can be shown. Nothing here knows about React or the browser.
export class RuleError extends Error {}

const refuse = (message) => {
  throw new RuleError(message);
};

const pad = (n) => String(n).padStart(2, '0');
export const dateOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hasStarted = (event, now) => new Date(`${event.date}T${event.time}`) <= now;

const dayFormat = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const formatDay = (date) => dayFormat.format(new Date(`${date}T00:00`));

export const ticketsOf = (data, eventId) => data.tickets.filter((t) => t.eventId === eventId);
export const ticketFor = (data, eventId, studentId) =>
  data.tickets.find((t) => t.eventId === eventId && t.studentId === studentId);
export const findEvent = (data, id) => data.events.find((e) => e.id === id);

export const byStart = (a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);

// No 0, O, 1, I or L, because people read these codes from a phone and type them.
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newCode(data, random = Math.random) {
  let code;
  do {
    code = Array.from({ length: 6 }, () => CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)]).join('');
  } while (data.tickets.some((t) => t.code === code));
  return code;
}

const upcomingEvent = (data, eventId, now, message) => {
  const event = findEvent(data, eventId) ?? refuse('This event no longer exists.');
  if (hasStarted(event, now)) refuse(message);
  return event;
};

export function register(data, eventId, studentId, now) {
  const event = upcomingEvent(data, eventId, now, 'This event has already started.');
  if (ticketFor(data, eventId, studentId)) refuse('You are already registered for this event.');
  if (!event.open) refuse('Registration for this event is closed.');
  if (ticketsOf(data, eventId).length >= event.capacity) refuse('All seats of this event are taken.');
  return { ...data, tickets: [...data.tickets, { code: newCode(data), eventId, studentId, present: false }] };
}

export function cancelTicket(data, code, now) {
  const ticket = data.tickets.find((t) => t.code === code) ?? refuse('This ticket no longer exists.');
  upcomingEvent(data, ticket.eventId, now, 'The event has started, so the ticket can’t be cancelled.');
  if (ticket.present) refuse('You are already checked in, so the ticket can’t be cancelled.');
  return { ...data, tickets: data.tickets.filter((t) => t !== ticket) };
}

function readForm(form, now) {
  const title = form.title?.trim() || refuse('Give the event a title.');
  const venue = form.venue?.trim() || refuse('Say where the event takes place.');
  const { date, time } = form;
  if (!date || !time || Number.isNaN(Date.parse(`${date}T${time}`))) refuse('Choose a date and a time.');
  if (hasStarted({ date, time }, now)) refuse('The event has to start in the future.');
  const capacity = Number(form.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 5000) refuse('Seats must be a whole number from 1 to 5,000.');
  return { title, venue, date, time, capacity };
}

// Without an id the form is a new event.
export function saveEvent(data, id, form, now) {
  if (id === undefined) {
    const next = { id: String(Math.max(0, ...data.events.map((e) => Number(e.id))) + 1), open: true, ...readForm(form, now) };
    return { ...data, events: [...data.events, next] };
  }
  const event = upcomingEvent(data, id, now, 'An event that has started can’t be changed.');
  const changes = readForm(form, now);
  const taken = ticketsOf(data, id).length;
  if (changes.capacity < taken) refuse(`${taken} students are registered, so the event needs at least ${taken} seats.`);
  return { ...data, events: data.events.map((e) => (e === event ? { ...event, ...changes } : e)) };
}

export function deleteEvent(data, id, now) {
  const event = upcomingEvent(data, id, now, 'An event that has started can’t be deleted.');
  return {
    ...data,
    events: data.events.filter((e) => e !== event),
    tickets: data.tickets.filter((t) => t.eventId !== id),
  };
}

export function setOpen(data, id, open, now) {
  const event = upcomingEvent(data, id, now, 'Registration ended when the event started.');
  return { ...data, events: data.events.map((e) => (e === event ? { ...event, open } : e)) };
}

export function checkIn(data, eventId, typedCode, now) {
  const code = typedCode.trim().toUpperCase();
  const ticket = data.tickets.find((t) => t.code === code) ?? refuse(`There is no ticket with the code ${code || '(empty)'}.`);
  const event = findEvent(data, eventId) ?? refuse('This event no longer exists.');
  if (ticket.eventId !== eventId) refuse(`This ticket is for ${findEvent(data, ticket.eventId).title}.`);
  if (dateOf(now) < event.date) refuse(`Check-in opens on ${formatDay(event.date)}.`);
  if (ticket.present) refuse(`${data.students[ticket.studentId]} is already checked in.`);
  return setPresent(data, code, true);
}

export const setPresent = (data, code, present) => ({
  ...data,
  tickets: data.tickets.map((t) => (t.code === code ? { ...t, present } : t)),
});

// A certificate is for students who were checked in, and exists once the event has started.
export const hasCertificate = (data, ticket, now) => ticket.present && hasStarted(findEvent(data, ticket.eventId), now);
