import { useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Poster, { useTurning } from '../Poster.jsx';
import { byStart, dateOf, hasStarted, ticketFor, ticketsOf } from '../rules.js';
import { DEMO_LOGINS } from '../sample-data.js';
import { useStore } from '../store.js';
import TicketWall from '../TicketWall.jsx';
import { wantsStillness } from '../useShine.js';
import { useTitle } from '../useTitle.js';

// What the poster says about the seats.
function noteFor(event, tickets, own) {
  if (own) return `You have seat ${own.seat}`;
  if (tickets.length >= event.capacity) return 'All seats are taken';
  if (!event.open) return 'Registration is closed';
  return `${event.capacity - tickets.length} of ${event.capacity} seats free`;
}

export default function Events() {
  const { data, role } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const programme = useRef(null);
  const search = searchParams.get('search') ?? '';
  const studentId = DEMO_LOGINS[role]?.studentId;
  const now = new Date();
  useTitle('Events');

  const coming = data.events.filter((e) => !hasStarted(e, now)).sort(byStart);
  const events = coming.filter((e) => `${e.title} ${e.venue}`.toLowerCase().includes(search.trim().toLowerCase()));
  useTurning(programme, events.map((e) => e.id).join());

  return (
    <>
      <section className="hero">
        <TicketWall data={data} events={coming} onPick={(event) => navigate(`/events/${event.id}`, { viewTransition: true })} />
        <div className="hero-text">
          <h1>
            <span>Take a</span> <span>ticket</span>
          </h1>
          <p>
            {coming.length} {coming.length === 1 ? 'event is' : 'events are'} coming up on campus. Choose your seat, go through the door
            with your ticket, and get a certificate afterwards.
          </p>
          <button
            type="button"
            className="button"
            onClick={() => programme.current.scrollIntoView({ behavior: wantsStillness() ? 'auto' : 'smooth' })}
          >
            See the programme
          </button>
        </div>
      </section>

      <section className="page programme" ref={programme}>
        <div className="page-head">
          <h2 className="title">Programme</h2>
          <label className="search">
            Search by title or place
            <input
              type="search"
              value={search}
              onChange={(e) => setSearchParams(e.target.value ? { search: e.target.value } : {}, { replace: true, preventScrollReset: true })}
            />
          </label>
        </div>
        {events.length === 0 && <p>{search ? `No event matches “${search}”.` : 'No event is planned at the moment.'}</p>}
        <ul className="posters">
          {events.map((event, i) => {
            const note = noteFor(event, ticketsOf(data, event.id), studentId && ticketFor(data, event.id, studentId));
            return <Poster key={event.id} event={event} isWide={i === 0} note={event.date === dateOf(now) ? `Today. ${note}` : note} />;
          })}
        </ul>
      </section>
    </>
  );
}
