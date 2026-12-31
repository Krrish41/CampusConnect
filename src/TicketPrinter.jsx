import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ticketsOf } from './rules.js';
import { Ticket } from './Ticket.jsx';
import { useShine } from './useShine.js';

// The new ticket comes out of a slot at the edge of the screen. The page behind it stays usable.
export default function TicketPrinter({ data, event, name, onClose }) {
  const scope = useRef(null);
  useShine(scope);
  return (
    <aside className="printer" ref={scope} aria-label="Your new ticket">
      <div className="printer-slot" />
      <div className="printer-paper">
        <Ticket event={event} taken={ticketsOf(data, event.id).length} name={name} />
      </div>
      <div className="printer-actions">
        <Link className="button" to="/tickets">
          Open my ticket
        </Link>
        <button type="button" className="button quiet" onClick={onClose}>
          Close
        </button>
      </div>
    </aside>
  );
}
