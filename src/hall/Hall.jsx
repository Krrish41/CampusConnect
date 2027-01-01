import { useEffect, useMemo, useRef, useState } from 'react';
import { useTitleFont } from '../fit-title.js';
import { pictureOf } from '../pictures.js';
import { formatDay } from '../rules.js';
import { SeatPlan } from '../Ticket.jsx';
import { stockOf, titleLines } from '../ticket-art.js';
import { wantsStillness } from '../useShine.js';
import { createHall } from './hall.js';

const OVERVIEW = { kind: 'overview' };
const NO_SHIFT = [0, 0];

// The hall of an event. `showArrivals`: only guests who are checked in sit in their seats, the others’ seats are gold.
// `label(seat)` says what the small sign at the pointer shows. `screen` is the text on the screen of a hall
// without an event. Without WebGL there is the seating plan instead.
export default function Hall({ event, tickets, own, view = OVERVIEW, shift = NO_SHIFT, showArrivals, onPick, label, screen }) {
  const canvas = useRef(null);
  const hall = useRef(null);
  const pick = useRef(onPick);
  const [pointed, setPointed] = useState(null);
  const [isFlat, setFlat] = useState(false);
  const [round, setRound] = useState(0); // counts up when the browser gives the graphics card back
  const isReady = useTitleFont();
  const { id, capacity, title, date, time, venue, picture } = event;
  useEffect(() => {
    pick.current = onPick;
  });

  useEffect(() => {
    if (!isReady) return;
    const element = canvas.current;
    const colour = getComputedStyle(element).getPropertyValue('--stock').trim();
    hall.current = createHall(element, {
      event: { id, capacity },
      colour,
      screen: { ...(screen ?? { lines: titleLines(title), footer: [`${formatDay(date)}, ${time}`, venue] }), colour },
      picture: pictureOf(picture),
      still: wantsStillness(),
      onHover: setPointed,
      onPick: (seat) => pick.current?.(seat),
    });
    if (!hall.current) setFlat(true);
    return () => {
      hall.current?.destroy();
      hall.current = null;
    };
  }, [isReady, round, id, capacity, title, date, time, venue, picture, screen]);

  const marks = useMemo(
    () => new Map(tickets.filter((t) => t.seat !== own || t.present).map((t) => [t.seat, showArrivals && !t.present ? 'expected' : 'guest'])),
    [tickets, own, showArrivals]
  );
  useEffect(() => hall.current?.setSeats(marks, own), [isReady, round, marks, own, id, capacity, title, date, time, venue, picture, screen]);
  const [x, y] = shift;
  useEffect(() => hall.current?.setShift(x, y), [isReady, round, x, y, capacity]);
  const { kind, seat, takes } = view;
  useEffect(() => hall.current?.setView({ kind, seat }, takes), [isReady, round, kind, seat, takes, capacity]);

  useEffect(() => {
    const element = canvas.current;
    const lost = (e) => e.preventDefault();
    const back = () => setRound((n) => n + 1);
    element.addEventListener('webglcontextlost', lost);
    element.addEventListener('webglcontextrestored', back);
    return () => {
      element.removeEventListener('webglcontextlost', lost);
      element.removeEventListener('webglcontextrestored', back);
    };
  }, []);

  const sign = pointed && label?.(pointed.seat);
  return (
    <div className={`hall stock-${stockOf(event)}`} aria-hidden="true">
      <canvas ref={canvas} hidden={isFlat} />
      {isFlat && <SeatPlan event={event} tickets={tickets} own={own} />}
      {sign && (
        <span className="seat-sign" style={{ left: pointed.x, top: pointed.y }}>
          {sign}
        </span>
      )}
    </div>
  );
}
