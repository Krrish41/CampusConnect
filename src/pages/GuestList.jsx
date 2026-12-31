import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { checkIn, dateOf, findEvent, formatDay, setPresent, ticketsOf } from '../rules.js';
import { change, useStore } from '../store.js';
import { Ticket } from '../Ticket.jsx';
import { useShine } from '../useShine.js';
import { useTitle } from '../useTitle.js';
import NotFound from './NotFound.jsx';

// The ticket of the guest at the door, whose stub has just been torn off.
function TornTicket({ event, taken, name }) {
  const scope = useRef(null);
  useShine(scope);
  return (
    <div className="ticket-stage just-torn" ref={scope} aria-hidden="true">
      <Ticket event={event} taken={taken} name={name} isTorn />
    </div>
  );
}

export default function GuestList() {
  const { data } = useStore();
  const event = findEvent(data, useParams().id);
  const [message, setMessage] = useState({});
  useTitle(event ? `Guest list of ${event.title}` : undefined);

  if (!event) return <NotFound />;
  const guests = ticketsOf(data, event.id)
    .map((ticket) => ({ ...ticket, name: data.students[ticket.studentId] }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const present = guests.filter((g) => g.present).length;
  const isOpen = dateOf(new Date()) >= event.date;

  const checkInWith = (code) => {
    try {
      change((old, at) => checkIn(old, event.id, code, at));
      const guest = guests.find((g) => g.code === code.trim().toUpperCase());
      setMessage({ text: `${guest.name} is checked in.`, guest });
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

  return (
    <div className="page">
      <Link to="/manage">All events</Link>
      <h1 className="title">{event.title}</h1>
      <p>
        {formatDay(event.date)}, {event.time}, <span className="place">{event.venue}</span>
      </p>
      <p>
        <strong className="big">
          {present} of {guests.length}
        </strong>{' '}
        registered students are checked in
      </p>
      {isOpen ? (
        <form className="check-in" onSubmit={submit}>
          <label>
            Ticket code
            <input name="code" required maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </label>
          <button className="button">Check in</button>
        </form>
      ) : (
        <p>Check-in opens on {formatDay(event.date)}.</p>
      )}
      <p role="status" className={message.failed ? 'error' : 'done'}>
        {message.text}
      </p>
      {message.guest && <TornTicket key={message.guest.code} event={event} taken={guests.length} name={message.guest.name} />}

      {guests.length === 0 && <p>Nobody has registered yet.</p>}
      <ul className="rows">
        {guests.map(({ code, name, present: isPresent }) => (
          <li key={code}>
            <div>
              <strong>{name}</strong>
              <br />
              <code>{code}</code>
            </div>
            {isPresent && (
              <span>
                <span className="done">Checked in</span>{' '}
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
              </span>
            )}
            {!isPresent && isOpen && (
              <button type="button" className="link" onClick={() => checkInWith(code)} aria-label={`Check in ${name}`}>
                Check in
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
