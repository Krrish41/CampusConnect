import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../components.jsx';
import CopyButton from '../CopyButton.jsx';
import { byStart, cancelTicket, dateOf, findEvent, formatDay, hasCertificate, hasStarted, ticketsOf } from '../rules.js';
import { DEMO_LOGINS } from '../sample-data.js';
import { change, useStore } from '../store.js';
import { dayParts, HeldTicket, Ticket } from '../Ticket.jsx';
import { stockOf } from '../ticket-art.js';
import { useShine } from '../useShine.js';
import { useTitle } from '../useTitle.js';

// The ticket in the hand leans with the light.
const lean = (light, scope) => {
  scope.style.setProperty(`--light-x`, light.x.toFixed(3));
  scope.style.setProperty(`--light-y`, light.y.toFixed(3));
};

// What to do with the ticket now, in one line and one button.
function NextStep({ ticket, event, now, onCancel }) {
  const isToday = event.date === dateOf(now);
  return (
    <div className="next-step">
      <h2>{ticket.present ? 'You are in' : isToday ? `Today at ${event.time}` : formatDay(event.date)}</h2>
      <p>
        {ticket.present && `Your stub is at the door of ${event.venue}, and seat ${ticket.seat} is yours.`}
        {!ticket.present && isToday && `Go to the door of ${event.venue} and hold this ticket against the reader. It lets you in and keeps the stub.`}
        {!ticket.present && !isToday && `The door of ${event.venue} opens on the day, and the event starts at ${event.time}. Keep the ticket until then.`}
      </p>
      <div className="actions">
        {(isToday || ticket.present) && (
          <Link className="button" to={`/tickets/${ticket.code}/door`} viewTransition>
            {ticket.present ? 'Go to my seat' : 'Go to the door'}
          </Link>
        )}
        <Link className="button quiet" to={`/events/${event.id}`} viewTransition>
          See the hall
        </Link>
      </div>
      <p className="code-row">
        Code <strong className="ticket-code">{ticket.code}</strong> <CopyButton text={ticket.code} name="ticket code" />
      </p>
      {!ticket.present && !hasStarted(event, now) && (
        <button type="button" className="link" onClick={onCancel} aria-label={`Cancel ticket for ${event.title}`}>
          Cancel ticket
        </button>
      )}
    </div>
  );
}

export default function Tickets() {
  const { data } = useStore();
  const { code } = useParams();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(null);
  const [error, setError] = useState('');
  const hand = useRef(null);
  const now = new Date();
  useTitle('My tickets');

  const mine = data.tickets
    .filter((t) => t.studentId === DEMO_LOGINS.student.studentId)
    .map((ticket) => ({ ticket, event: findEvent(data, ticket.eventId), tickets: ticketsOf(data, ticket.eventId) }))
    .sort((a, b) => byStart(a.event, b.event));
  // Latecomers can still go in until the day is over.
  const isUsable = ({ event }) => !hasStarted(event, now) || event.date === dateOf(now);
  const upcoming = mine.filter(isUsable);
  const past = mine.filter((entry) => !isUsable(entry) || hasCertificate(data, entry.ticket, now)).reverse();
  const active = Math.max(0, upcoming.findIndex((entry) => entry.ticket.code === code));
  const name = DEMO_LOGINS.student.name;
  const souvenirs = useRef(null);
  useShine(hand, lean);
  useShine(souvenirs);

  const show = (next) => navigate(`/tickets/${next}`, { replace: true, preventScrollReset: true });
  const cancel = () => {
    try {
      change(cancelTicket, asking.ticket.code);
      setError('');
    } catch (problem) {
      setError(problem.message);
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
        <section className="hand" ref={hand} aria-label="Coming events">
          <ul className="fan">
            {upcoming.map(({ ticket, event, tickets }, i) => (
              <li
                key={ticket.code}
                className={i === active ? 'in-hand' : undefined}
                style={{ '--place': i - active, '--far': Math.abs(i - active) }}
                aria-hidden={i !== active}
                onClick={i === active ? undefined : () => show(ticket.code)}
              >
                <HeldTicket event={event} tickets={tickets} ticket={ticket} name={name} titleAs="h3" isActive={i === active} />
              </li>
            ))}
          </ul>
          <NextStep {...upcoming[active]} now={now} onCancel={() => setAsking(upcoming[active])} />
          {upcoming.length > 1 && (
            <div className="stubs" role="group" aria-label="Choose a ticket">
              {upcoming.map(({ ticket, event }, i) => {
                const date = dayParts(event.date);
                return (
                  <button key={ticket.code} type="button" className={`stub-button stock-${stockOf(event)}`} aria-pressed={i === active} onClick={() => show(ticket.code)}>
                    <span className="stub-button-day">{date.day}</span>
                    <span>{event.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      <h2 className="title small">Past events</h2>
      {past.length === 0 && <p>Events you have been to appear here.</p>}
      <ul className="souvenirs" ref={souvenirs}>
        {past.map(({ ticket, event, tickets }) => (
          <li key={ticket.code}>
            <div className="ticket-width">
              <Ticket event={event} tickets={tickets} titleAs="h3" isTorn={ticket.present} />
            </div>
            {hasCertificate(data, ticket, now) ? (
              <Link to={`/certificates/${ticket.code}`} viewTransition aria-label={`Open certificate for ${event.title}`}>
                Open certificate
              </Link>
            ) : (
              <p className="muted">You were not checked in, so there is no certificate.</p>
            )}
          </li>
        ))}
      </ul>

      {asking && (
        <ConfirmDialog
          title="Cancel this ticket?"
          text={`Seat ${asking.ticket.seat} at ${asking.event.title} becomes free for someone else.`}
          action="Cancel ticket"
          keep="Keep ticket"
          onConfirm={cancel}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
}
