import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Seats } from '../components.jsx';
import { byStart, formatDay, hasStarted, register, ticketFor, ticketsOf } from '../rules.js';
import { DEMO_LOGINS } from '../sample-data.js';
import { change, useStore } from '../store.js';
import { useTitle } from '../useTitle.js';

function EventAction({ event, taken, ticket, role, onRegister }) {
  if (ticket) return <Link to="/tickets">Open my ticket</Link>;
  if (taken >= event.capacity) return <p className="muted">All seats are taken</p>;
  if (!event.open) return <p className="muted">Registration is closed</p>;
  if (role === 'admin') return null;
  if (!role) {
    return (
      <Link className="button quiet" to="/login" state={{ from: '/', needs: 'student' }} aria-label={`Log in to register for ${event.title}`}>
        Log in to register
      </Link>
    );
  }
  return (
    <button type="button" className="button quiet" onClick={onRegister} aria-label={`Register for ${event.title}`}>
      Register
    </button>
  );
}

export default function Events() {
  const { data, role } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [message, setMessage] = useState({});
  const search = searchParams.get('search') ?? '';
  const studentId = DEMO_LOGINS[role]?.studentId;
  const now = new Date();
  useTitle('Events');

  const events = data.events
    .filter((e) => !hasStarted(e, now) && `${e.title} ${e.venue}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort(byStart);

  const registerFor = (event) => {
    try {
      change((old, at) => register(old, event.id, studentId, at));
      setMessage({ text: `You have a seat at ${event.title}. Your ticket is under My tickets.` });
    } catch (e) {
      setMessage({ text: e.message, failed: true });
    }
  };

  return (
    <div className="page">
      <h1>Events on campus</h1>
      <p>Register for an event, show your ticket at the door, and get a certificate afterwards.</p>
      <label className="search">
        Search by title or place
        <input
          type="search"
          value={search}
          onChange={(e) => setSearchParams(e.target.value ? { search: e.target.value } : {}, { replace: true })}
        />
      </label>
      <p role="status" className={message.failed ? 'error' : 'done'}>
        {message.text}
      </p>
      {events.length === 0 && <p>{search ? `No event matches “${search}”.` : 'No event is planned at the moment.'}</p>}
      <ul className="event-list">
        {events.map((event) => {
          const taken = ticketsOf(data, event.id).length;
          return (
            <li key={event.id}>
              <div>
                <h2>{event.title}</h2>
                <p>
                  {formatDay(event.date)}, {event.time}, <span className="place">{event.venue}</span>
                </p>
                <Seats taken={taken} capacity={event.capacity} />
              </div>
              <EventAction
                event={event}
                taken={taken}
                role={role}
                ticket={ticketFor(data, event.id, studentId)}
                onRegister={() => registerFor(event)}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
