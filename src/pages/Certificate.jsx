import { useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { findEvent, formatDay, hasCertificate, ticketsOf } from '../rules.js';
import { DEMO_LOGINS } from '../sample-data.js';
import { useStore } from '../store.js';
import { SeatPlan } from '../Ticket.jsx';
import { useShine } from '../useShine.js';
import { useTitle } from '../useTitle.js';
import NotFound from './NotFound.jsx';

export default function Certificate() {
  const { data } = useStore();
  const { code } = useParams();
  const ticket = data.tickets.find((t) => t.code === code && t.studentId === DEMO_LOGINS.student.studentId);
  const scope = useRef(null);
  useTitle('Certificate');
  useShine(scope);

  if (!ticket || !hasCertificate(data, ticket, new Date())) return <NotFound />;
  const event = findEvent(data, ticket.eventId);
  return (
    <div className="page">
      <article className="certificate" ref={scope}>
        <SeatPlan event={event} taken={ticketsOf(data, event.id).length} />
        <h1 className="title">Certificate of participation</h1>
        <p className="certificate-name">{data.students[ticket.studentId]}</p>
        <p>
          took part in <strong>{event.title}</strong>
          <br />
          on {formatDay(event.date)} at {event.venue}
        </p>
        <p className="muted">Ticket {ticket.code}. Sample from a prototype, not a real certificate.</p>
      </article>
      <div className="actions no-print">
        <button type="button" className="button" onClick={() => window.print()}>
          Print or save as PDF
        </button>
        <Link className="button quiet" to="/tickets">
          Back to my tickets
        </Link>
      </div>
    </div>
  );
}
