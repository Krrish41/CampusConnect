import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Hall from '../hall/Hall.jsx';
import { useWideScreen } from '../hall/useWideScreen.js';
import { findEvent, formatDay, freeSeats, hasStarted, register, ticketFor, ticketsOf } from '../rules.js';
import { DEMO_LOGINS } from '../sample-data.js';
import { change, useStore } from '../store.js';
import { goodSeat, stockOf } from '../ticket-art.js';
import TicketPrinter from '../TicketPrinter.jsx';
import { useTitle } from '../useTitle.js';
import NotFound from './NotFound.jsx';

const OVERVIEW = { kind: 'overview' };

export default function EventPage() {
  const { data, role } = useStore();
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [isSitting, setSitting] = useState(false);
  const [isPrinted, setPrinted] = useState(false);
  // The address keeps the seat for a reload and for the way through the login.
  const [asked, setAsked] = useState(() => Number(searchParams.get('seat')));
  const isWide = useWideScreen();
  const event = findEvent(data, id);
  const tickets = useMemo(() => ticketsOf(data, id), [data, id]);
  const free = useMemo(() => (event ? freeSeats(event, tickets) : []), [event, tickets]);
  const shift = useMemo(() => (isWide ? [0.3, 0] : [0, 0]), [isWide]);
  useTitle(event?.title);

  if (!event) return <NotFound />;
  const studentId = DEMO_LOGINS[role]?.studentId;
  const own = studentId && ticketFor(data, id, studentId);
  const isOver = hasStarted(event, new Date());
  const canBook = !own && !isOver && event.open && free.length > 0 && role !== 'admin';
  const seat = own?.seat ?? (canBook ? (free.includes(asked) ? asked : goodSeat(event, free)) : undefined);

  const choose = (next) => {
    if (!canBook || !free.includes(next)) return;
    setError('');
    setAsked(next);
    setSearchParams({ seat: next }, { replace: true, preventScrollReset: true });
  };
  const step = (by) => choose(free[(free.indexOf(seat) + by + free.length) % free.length]);
  const book = () => {
    if (!role) {
      navigate('/login', { state: { from: `/events/${id}?seat=${seat}`, needs: 'student' }, viewTransition: true });
      return;
    }
    try {
      change((old, at) => register(old, id, studentId, seat, at));
      setError('');
      setPrinted(true);
    } catch (problem) {
      setError(problem.message);
    }
  };
  const label = (n) => (n === own?.seat ? 'Your seat' : free.includes(n) ? `Seat ${n}` : `Seat ${n} is taken`);
  const seats = () => {
    if (own) return `Seat ${own.seat} is yours.`;
    if (isOver) return 'This event has started.';
    if (!event.open) return 'Registration is closed.';
    return free.length ? `${free.length} of ${event.capacity} seats are free.` : 'All seats are taken.';
  };

  return (
    <section className={`hall-page stock-${stockOf(event)}`}>
      <Hall
        event={event}
        tickets={tickets}
        own={seat}
        view={isSitting && seat ? { kind: 'seat', seat } : OVERVIEW}
        shift={shift}
        onPick={choose}
        label={label}
      />
      <div className="hall-text">
        <Link to="/" viewTransition>
          All events
        </Link>
        <h1 className="title">{event.title}</h1>
        <p className="lead">
          {formatDay(event.date)}, {event.time}
          <br />
          {event.venue}
        </p>
        {event.about && <p>{event.about}</p>}
        <p role="status" className="seat-count">
          {seats()}
        </p>
        {canBook && (
          <div className="seat-choice">
            <div className="stepper" role="group" aria-label="Choose a seat">
              <button type="button" className="step" onClick={() => step(-1)} aria-label="Previous free seat">
                <span className="arrow back" />
              </button>
              <output>Seat {seat}</output>
              <button type="button" className="step" onClick={() => step(1)} aria-label="Next free seat">
                <span className="arrow" />
              </button>
            </div>
            <p>Click a free chair in the hall, or use the arrows.</p>
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          {canBook && (
            <button type="button" className="button" onClick={book}>
              {role ? `Take seat ${seat}` : `Log in and take seat ${seat}`}
            </button>
          )}
          {own && (
            <Link className="button" to={`/tickets/${own.code}`} viewTransition>
              Open my ticket
            </Link>
          )}
          {role === 'admin' && (
            <Link className="button" to={`/manage/${id}`} viewTransition>
              Open the guest list
            </Link>
          )}
          {seat && (
            <button type="button" className="button quiet" onClick={() => setSitting(!isSitting)}>
              {isSitting ? 'Back to the whole hall' : `Look from seat ${seat}`}
            </button>
          )}
        </div>
      </div>
      {isPrinted && own && (
        <TicketPrinter event={event} tickets={tickets} ticket={own} name={data.students[studentId]} onClose={() => setPrinted(false)} />
      )}
    </section>
  );
}
