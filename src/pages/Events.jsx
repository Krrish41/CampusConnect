import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EventRow } from '../components.jsx';
import { byStart, hasStarted, register, ticketFor, ticketsOf } from '../rules.js';
import { DEMO_LOGINS } from '../sample-data.js';
import { change, useStore } from '../store.js';
import TicketPrinter from '../TicketPrinter.jsx';
import TicketWall from '../TicketWall.jsx';
import { useShine, wantsStillness } from '../useShine.js';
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
  const [printed, setPrinted] = useState(null);
  const programme = useRef(null);
  useShine(programme);
  const search = searchParams.get('search') ?? '';
  const studentId = DEMO_LOGINS[role]?.studentId;
  const now = new Date();
  useTitle('Events');

  const coming = data.events.filter((e) => !hasStarted(e, now)).sort(byStart);
  const events = coming.filter((e) => `${e.title} ${e.venue}`.toLowerCase().includes(search.trim().toLowerCase()));

  const registerFor = (event) => {
    try {
      change((old, at) => register(old, event.id, studentId, at));
      setMessage({ text: `You have a seat at ${event.title}. Your ticket is under My tickets.` });
      setPrinted(event.id);
    } catch (e) {
      setPrinted(null);
      setMessage({ text: e.message, failed: true });
    }
  };

  const goTo = (element, block) => element?.scrollIntoView({ block, behavior: wantsStillness() ? 'auto' : 'smooth' });
  // The wall shows events that the search hides, so the search is cleared first.
  const pick = (event) => {
    setSearchParams({}, { replace: true });
    requestAnimationFrame(() => {
      const row = document.getElementById(`event-${event.id}`);
      goTo(row, 'center');
      row?.animate([{ background: 'var(--stock)' }, { background: 'var(--stock)', offset: 0.6 }, {}], 1800);
    });
  };
  const printedEvent = printed && coming.find((e) => e.id === printed);

  return (
    <>
      <section className="hero">
        <TicketWall data={data} events={coming} onPick={pick} />
        <div className="hero-text">
          <h1>
            <span>Take a</span> <span>ticket</span>
          </h1>
          <p>
            {coming.length} {coming.length === 1 ? 'event is' : 'events are'} coming up on campus. Book a seat, tear off the stub at the
            door, and get a certificate afterwards.
          </p>
          <button type="button" className="button" onClick={() => goTo(programme.current, 'start')}>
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
              onChange={(e) => setSearchParams(e.target.value ? { search: e.target.value } : {}, { replace: true })}
            />
          </label>
        </div>
        <p>Every dot is a seat. The shiny ones are taken.</p>
        <p role="status" className={message.failed ? 'error' : 'done'}>
          {message.text}
        </p>
        {events.length === 0 && <p>{search ? `No event matches “${search}”.` : 'No event is planned at the moment.'}</p>}
        <ul className="event-list">
          {events.map((event) => {
            const taken = ticketsOf(data, event.id).length;
            return (
              <EventRow key={event.id} event={event} taken={taken}>
                <EventAction
                  event={event}
                  taken={taken}
                  role={role}
                  ticket={ticketFor(data, event.id, studentId)}
                  onRegister={() => registerFor(event)}
                />
              </EventRow>
            );
          })}
        </ul>
      </section>
      {printedEvent && (
        <TicketPrinter key={printed} data={data} event={printedEvent} name={data.students[studentId]} onClose={() => setPrinted(null)} />
      )}
    </>
  );
}
