import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components.jsx';
import CopyButton from '../CopyButton.jsx';
import { qrPath } from '../qr.js';
import { byStart, cancelTicket, findEvent, formatDay, hasCertificate, hasStarted } from '../rules.js';
import { DEMO_LOGINS } from '../sample-data.js';
import { change, useStore } from '../store.js';
import { useTitle } from '../useTitle.js';

function QrCode({ code }) {
  const { width, path } = qrPath(code);
  return (
    <svg className="qr" viewBox={`0 0 ${width} ${width}`} role="img" aria-label={`QR code with the ticket code ${code}`}>
      <rect width={width} height={width} fill="#fff" />
      <path d={path} />
    </svg>
  );
}

function Ticket({ ticket, event, onCancel }) {
  return (
    <li className="card ticket">
      <QrCode code={ticket.code} />
      <div>
        <h3>{event.title}</h3>
        <p>
          {formatDay(event.date)}, {event.time}
          <br />
          {event.venue}
        </p>
        <p className="code-row">
          <span className="ticket-code">{ticket.code}</span>
          <CopyButton text={ticket.code} name="ticket code" />
        </p>
        {ticket.present ? (
          <p className="done">You are checked in.</p>
        ) : (
          <button type="button" className="link" onClick={onCancel} aria-label={`Cancel ticket for ${event.title}`}>
            Cancel ticket
          </button>
        )}
      </div>
    </li>
  );
}

export default function Tickets() {
  const { data } = useStore();
  const [asking, setAsking] = useState(null);
  const [error, setError] = useState('');
  const now = new Date();
  useTitle('My tickets');

  const mine = data.tickets
    .filter((t) => t.studentId === DEMO_LOGINS.student.studentId)
    .map((ticket) => ({ ticket, event: findEvent(data, ticket.eventId) }))
    .sort((a, b) => byStart(a.event, b.event));
  const upcoming = mine.filter(({ event }) => !hasStarted(event, now));
  const past = mine.filter(({ event }) => hasStarted(event, now)).reverse();

  const cancel = ({ code }) => {
    try {
      change((old, at) => cancelTicket(old, code, at));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="page">
      <h1>My tickets</h1>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {upcoming.length === 0 ? (
        <p>
          You have no ticket for a coming event. <Link to="/">See all events</Link>
        </p>
      ) : (
        <>
          <p>Show the code at the door. The admin types it in to check you in.</p>
          <ul className="tickets">
            {upcoming.map(({ ticket, event }) => (
              <Ticket key={ticket.code} ticket={ticket} event={event} onCancel={() => setAsking({ ticket, event })} />
            ))}
          </ul>
        </>
      )}

      <h2>Past events</h2>
      {past.length === 0 && <p>Events you have been to appear here.</p>}
      <ul className="rows">
        {past.map(({ ticket, event }) => (
          <li key={ticket.code}>
            <div>
              <strong>{event.title}</strong>
              <br />
              {formatDay(event.date)}
            </div>
            {hasCertificate(data, ticket, now) ? (
              <Link to={`/certificates/${ticket.code}`} aria-label={`Open certificate for ${event.title}`}>
                Open certificate
              </Link>
            ) : (
              <span className="muted">Not checked in, no certificate</span>
            )}
          </li>
        ))}
      </ul>

      {asking && (
        <ConfirmDialog
          title="Cancel this ticket?"
          text={`Your seat at ${asking.event.title} becomes free for someone else.`}
          action="Cancel ticket"
          keep="Keep ticket"
          onConfirm={() => cancel(asking.ticket)}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
}
