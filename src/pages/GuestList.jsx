import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageTitle } from '../components.jsx';
import Hall from '../hall/Hall.jsx';
import { useWideScreen } from '../hall/useWideScreen.js';
import { checkIn, dateOf, findEvent, formatDay, setPresent, ticketsOf } from '../rules.js';
import Scanner from '../Scanner.jsx';
import { change, useStore } from '../store.js';
import { stockOf } from '../ticket-art.js';
import { useTitle } from '../useTitle.js';
import NotFound from './NotFound.jsx';

export default function GuestList() {
  const { data } = useStore();
  const { id } = useParams();
  const event = findEvent(data, id);
  const [message, setMessage] = useState({});
  const [isScanning, setScanning] = useState(false);
  const isWide = useWideScreen();
  const shift = useMemo(() => (isWide ? [0.3, 0] : [0, 0]), [isWide]);
  const tickets = useMemo(() => ticketsOf(data, id), [data, id]);
  useTitle(event ? `Guest list of ${event.title}` : undefined);

  if (!event) return <NotFound />;
  const guests = tickets.map((ticket) => ({ ...ticket, name: data.students[ticket.studentId] })).sort((a, b) => a.name.localeCompare(b.name));
  const present = guests.filter((g) => g.present).length;
  const isOpen = dateOf(new Date()) >= event.date;
  const guestOn = (seat) => guests.find((g) => g.seat === seat);

  const checkInWith = (code) => {
    try {
      change((old, at) => checkIn(old, id, code, at));
      const guest = guests.find((g) => g.code === code.trim().toUpperCase());
      setMessage({ text: `${guest.name} is checked in. Seat ${guest.seat}.`, seat: guest.seat });
      return true;
    } catch (e) {
      setMessage({ text: e.message, failed: true });
      return false;
    }
  };
  const submit = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (checkInWith(new FormData(form).get('code'))) form.reset();
    form.elements.code.focus();
  };
  const label = (seat) => {
    const guest = guestOn(seat);
    return guest ? `${guest.name}, seat ${seat}${guest.present ? '' : ', not here yet'}` : `Seat ${seat} is free`;
  };

  return (
    <>
      <section className={`hall-page stock-${stockOf(event)}`}>
        <Hall event={event} tickets={tickets} own={message.seat} shift={shift} showArrivals label={label} />
        <div className="hall-text">
          <Link to="/manage" viewTransition>
            All events
          </Link>
          <PageTitle>{event.title}</PageTitle>
          <p className="lead">
            {formatDay(event.date)}, {event.time}
            <br />
            {event.venue}
          </p>
          <p>
            <strong className="big">
              {present} of {guests.length}
            </strong>{' '}
            guests are in the hall. Gold seats wait for their guest.
          </p>
          {isOpen ? (
            <>
              <form className="check-in" noValidate onSubmit={submit}>
                <label>
                  Ticket code
                  <input name="code" required maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
                </label>
                <button className="button">Check in</button>
              </form>
              {isScanning ? (
                <Scanner onCode={checkInWith} onClose={() => setScanning(false)} />
              ) : (
                <button type="button" className="button quiet" onClick={() => setScanning(true)}>
                  Scan with the camera
                </button>
              )}
            </>
          ) : (
            <p>Check-in opens on {formatDay(event.date)}.</p>
          )}
          <p role="status" className={message.failed ? 'error' : 'done'}>
            {message.text}
          </p>
        </div>
      </section>

      <section className="page">
        <h2 className="title small">Guests</h2>
        {guests.length === 0 && <p>Nobody has registered yet.</p>}
        <ul className="guests">
          {guests.map(({ code, name, seat, present: isPresent }) => (
            <li key={code} className={isPresent ? 'here' : undefined}>
              <span className="guest-seat" aria-hidden="true">
                {seat}
              </span>
              <div>
                <strong>{name}</strong>
                <br />
                <code>{code}</code>
              </div>
              {isPresent ? (
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    change((old) => setPresent(old, code, false));
                    setMessage({ text: `The check-in of ${name} is undone.` });
                  }}
                  aria-label={`Undo check-in of ${name}`}
                >
                  Undo
                </button>
              ) : (
                isOpen && (
                  <button type="button" className="link" onClick={() => checkInWith(code)} aria-label={`Check in ${name}`}>
                    Check in
                  </button>
                )
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
