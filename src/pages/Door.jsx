import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageTitle } from '../components.jsx';
import Hall from '../hall/Hall.jsx';
import { useWideScreen } from '../hall/useWideScreen.js';
import { checkIn, dateOf, findEvent, formatDay, ticketsOf } from '../rules.js';
import { DEMO_LOGINS } from '../sample-data.js';
import { change, useStore } from '../store.js';
import { Ticket, Venue } from '../Ticket.jsx';
import { stockOf } from '../ticket-art.js';
import { useShine, wantsStillness } from '../useShine.js';
import { useTitle } from '../useTitle.js';
import NotFound from './NotFound.jsx';

const READING = 1500; // milliseconds
const WALK = 3600;
const ENTRANCE = { kind: 'entrance' };
// The hall stands behind the door, also where the door is not in the middle of the picture.
const AT_THE_DOOR = { wide: [0.11, 0.2], small: [-0.26, -0.25] };
const STEPS = [
  ['waiting', 'Hold your ticket against the reader.'],
  ['reading', 'It checks the code and keeps the stub.'],
  ['open', 'The door opens. Walk to your seat.'],
];

// The ticket in the hand. It can be dragged to the reader.
function Carried({ isReading, onReach, children }) {
  const element = useRef(null);
  const from = useRef(null);
  // The stub goes to the window of the reader.
  useLayoutEffect(() => {
    if (!isReading) {
      element.current.style.translate = '';
      return;
    }
    const middle = (name) => {
      const box = document.querySelector(name).getBoundingClientRect();
      return [box.left + box.width / 2, box.top + box.height / 2];
    };
    const [stub, reader] = [middle('.carried .ticket-stub'), middle('.reader-window')];
    const [x, y] = (element.current.style.translate || '0px 0px').split(' ').map(parseFloat);
    element.current.style.translate = `${x + reader[0] - stub[0]}px ${(y || 0) + reader[1] - stub[1]}px`;
  }, [isReading]);
  const move = (e) => {
    if (!from.current) return;
    const [x, y] = [e.clientX - from.current[0], e.clientY - from.current[1]];
    element.current.style.translate = `${x}px ${y}px`;
    const own = element.current.querySelector('.ticket-stub').getBoundingClientRect();
    const reader = document.querySelector('.reader').getBoundingClientRect();
    const isThere = own.right > reader.left && own.left < reader.right && own.bottom > reader.top && own.top < reader.bottom;
    if (isThere) {
      from.current = null;
      onReach();
    }
  };
  const drop = () => {
    from.current = null;
    if (!isReading) element.current.style.translate = '';
  };
  return (
    <div
      ref={element}
      className={isReading ? 'carried reading' : 'carried'}
      onPointerDown={(e) => {
        if (isReading) return;
        from.current = [e.clientX, e.clientY];
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={drop}
      onPointerCancel={drop}
    >
      {children}
    </div>
  );
}

export default function Door() {
  const { data } = useStore();
  const { code } = useParams();
  const ticket = data.tickets.find((t) => t.code === code && t.studentId === DEMO_LOGINS.student.studentId);
  const event = ticket && findEvent(data, ticket.eventId);
  const tickets = useMemo(() => (event ? ticketsOf(data, event.id) : []), [data, event]);
  const [phase, setPhase] = useState(ticket?.present ? 'inside' : 'waiting');
  const [error, setError] = useState('');
  const isWide = useWideScreen();
  const scene = useRef(null);
  const timer = useRef(0);
  useShine(scene);
  useTitle(event && `At the door of ${event.title}`);
  useEffect(() => () => clearTimeout(timer.current), []);
  const seat = ticket?.seat;
  const isIn = phase === 'open' || phase === 'inside';
  const view = useMemo(() => (isIn ? { kind: 'seat', seat, takes: WALK } : ENTRANCE), [isIn, seat]);

  if (!ticket) return <NotFound />;
  const isToday = event.date === dateOf(new Date());
  const read = () => {
    if (phase !== 'waiting' || !isToday) return;
    setPhase('reading');
    timer.current = setTimeout(
      () => {
        try {
          change((old, at) => checkIn(old, event.id, code, at));
          setPhase('open');
        } catch (problem) {
          setError(problem.message);
          setPhase('waiting');
        }
      },
      wantsStillness() ? 0 : READING
    );
  };
  const step = STEPS.findIndex(([name]) => name === (phase === 'inside' ? 'open' : phase));

  return (
    <section className={`door-page stock-${stockOf(event)} ${phase}`} ref={scene}>
      <Hall event={event} tickets={tickets} own={seat} view={view} shift={isWide ? AT_THE_DOOR.wide : AT_THE_DOOR.small} showArrivals />
      {phase !== 'inside' && (
        <div className="wall-front" aria-hidden="true">
          <div className="doorway">
            <p className="door-sign">
              <Venue name={event.venue} room={24} lines={3} />
            </p>
            <div className="leaf">
              <i />
            </div>
            <div className="leaf right">
              <i />
            </div>
          </div>
          <div className="reader">
            <div className="reader-window">
              <div className="beam" />
            </div>
            <p>{phase === 'waiting' ? (isToday ? 'Hold ticket here' : 'Closed') : phase === 'reading' ? 'Reading' : `Seat ${seat}`}</p>
            <div className="reader-slot" />
          </div>
          {isToday && (
            <Carried isReading={phase !== 'waiting'} onReach={read}>
              <Ticket event={event} tickets={tickets} ticket={ticket} name={data.students[ticket.studentId]} />
            </Carried>
          )}
        </div>
      )}

      <div className="door-text">
        <Link to={`/tickets/${code}`} viewTransition>
          Back to my ticket
        </Link>
        <PageTitle className="title small">{isIn ? `You are in. Seat ${seat}.` : event.title}</PageTitle>
        {isIn ? (
          <p>The gold seats are for guests who are still on their way. Drag the picture to look around.</p>
        ) : isToday ? (
          <ol className="door-steps">
            {STEPS.map(([name, text], i) => (
              <li key={name} aria-current={i === step ? 'step' : undefined}>
                {text}
              </li>
            ))}
          </ol>
        ) : (
          <p>The door opens on {formatDay(event.date)}.</p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!isIn && isToday && (
          <button type="button" className="button" onClick={read} disabled={phase !== 'waiting'}>
            Hold my ticket to the reader
          </button>
        )}
        <p role="status" className="hidden">
          {isIn && `You are checked in. Your seat is ${seat}.`}
        </p>
      </div>
    </section>
  );
}
