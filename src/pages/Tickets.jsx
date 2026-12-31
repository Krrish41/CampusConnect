import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components.jsx';
import CopyButton from '../CopyButton.jsx';
import { qrPath } from '../qr.js';
import { byStart, cancelTicket, checkIn, dateOf, findEvent, formatDay, hasCertificate, hasStarted, ticketsOf } from '../rules.js';
import { DEMO_LOGINS } from '../sample-data.js';
import { change, useStore } from '../store.js';
import { TearTicket } from '../Ticket.jsx';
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

function MyTicket({ ticket, event, taken, name, now, onCancel, onTear }) {
  const isToday = event.date === dateOf(now);
  return (
    <li className="my-ticket">
      <div className="ticket-stage">
        <TearTicket
          event={event}
          taken={taken}
          titleAs="h3"
          name={name}
          isTorn={ticket.present}
          onTear={isToday && !ticket.present ? onTear : undefined}
        />
      </div>
      <div className="at-the-door">
        <QrCode code={ticket.code} />
        <div>
          <p className="code-row">
            <span className="ticket-code">{ticket.code}</span>
            <CopyButton text={ticket.code} name="ticket code" />
          </p>
          <p>
            {ticket.present && <span className="done">You are checked in.</span>}
            {!ticket.present && isToday && 'At the door, pull the stub off or show the code.'}
            {!ticket.present && !isToday && `The stub comes off on ${formatDay(event.date)}.`}
          </p>
          {!ticket.present && !hasStarted(event, now) && (
            <button type="button" className="link" onClick={onCancel} aria-label={`Cancel ticket for ${event.title}`}>
              Cancel ticket
            </button>
          )}
        </div>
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
  // Latecomers can still be checked in until the day is over.
  const isUsable = ({ ticket, event }) => !hasStarted(event, now) || (event.date === dateOf(now) && !ticket.present);
  const upcoming = mine.filter(isUsable);
  const past = mine.filter((entry) => !isUsable(entry)).reverse();

  const attempt = (rule, ...args) => {
    try {
      change(rule, ...args);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="page">
      <h1 className="title">My tickets</h1>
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
          <ul className="tickets">
            {upcoming.map(({ ticket, event }) => (
              <MyTicket
                key={ticket.code}
                ticket={ticket}
                event={event}
                taken={ticketsOf(data, event.id).length}
                name={data.students[ticket.studentId]}
                now={now}
                onCancel={() => setAsking({ ticket, event })}
                onTear={() => attempt(checkIn, event.id, ticket.code)}
              />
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
          onConfirm={() => attempt(cancelTicket, asking.ticket.code)}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
}
