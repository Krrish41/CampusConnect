import { useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { findEvent, formatDay, hasCertificate, ticketsOf } from '../rules.js';
import { DEMO_LOGINS } from '../sample-data.js';
import { useStore } from '../store.js';
import { SeatPlan } from '../Ticket.jsx';
import { stockOf } from '../ticket-art.js';
import { useShine } from '../useShine.js';
import { useTitle } from '../useTitle.js';
import NotFound from './NotFound.jsx';

// Fine lines like on a banknote. Their shape comes from the ticket code, so every certificate has its own.
function rosette(code) {
  const [a, b, c, d] = [...code].map((letter) => letter.charCodeAt(0));
  const petals = 7 + (a % 9);
  const waves = petals * 2 + 3 + (b % 7);
  return Array.from({ length: 16 }, (_, ring) => {
    const points = Array.from({ length: 361 }, (_, i) => {
      const t = (i / 360) * 2 * Math.PI;
      const r = 42 + ring * 9 + (6 + (c % 5)) * Math.sin(petals * t + ring * 0.24) + (3 + (d % 4)) * Math.cos(waves * t - ring * 0.3);
      return `${(r * Math.cos(t) * 2.2).toFixed(1)} ${(r * Math.sin(t)).toFixed(1)}`;
    });
    return `M${points.join('L')}z`;
  }).join('');
}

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
      <article className={`certificate stock-${stockOf(event)}`} ref={scope}>
        <svg className="rosette" viewBox="-460 -210 920 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path d={rosette(ticket.code)} />
        </svg>
        <h1 className="title">Certificate of participation</h1>
        <p className="certificate-name">{data.students[ticket.studentId]}</p>
        <p>
          took part in <strong>{event.title}</strong>
          <br />
          on {formatDay(event.date)} at {event.venue}, in seat {ticket.seat}
        </p>
        <SeatPlan event={event} tickets={ticketsOf(data, event.id).filter((t) => t.present)} own={ticket.seat} />
        <p className="muted">
          Every dot is a seat. The shiny ones had a guest, the gold one was yours.
          <br />
          Ticket {ticket.code}. Sample from a prototype, not a real certificate.
        </p>
      </article>
      <div className="actions no-print">
        <button type="button" className="button" onClick={() => window.print()}>
          Print or save as PDF
        </button>
        <Link className="button quiet" to="/tickets" viewTransition>
          Back to my tickets
        </Link>
      </div>
    </div>
  );
}
