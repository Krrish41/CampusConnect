import { useCallback, useEffect, useRef } from 'react';
import { useTitleFont } from './fit-title.js';
import { ticketsOf } from './rules.js';
import { Ticket } from './Ticket.jsx';
import { useShine } from './useShine.js';

const COLUMNS = 3;
const AT_LEAST = 5;

// The coming events as a wall of passing tickets. It repeats the list below it, so screen readers skip it.
export default function TicketWall({ data, events, onPick }) {
  const wall = useRef(null);
  const plane = useRef(null);
  const isReady = useTitleFont();
  const lean = useCallback((light) => {
    if (!plane.current) return; // the page was left before the last frame
    plane.current.style.rotate = `${(-light.y).toFixed(3)} ${light.x.toFixed(3)} 0 ${(Math.hypot(light.x, light.y) * 6).toFixed(2)}deg`;
  }, []);
  useShine(wall, lean);
  const count = Math.max(AT_LEAST, events.length);

  // Only tickets in the picture are drawn. The others keep their place, but cost nothing.
  useEffect(() => {
    if (!wall.current) return;
    const watcher = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.target.classList.toggle('seen', entry.isIntersecting)),
      { root: wall.current, rootMargin: '40px' }
    );
    wall.current.querySelectorAll('.wall-ticket').forEach((ticket) => watcher.observe(ticket));
    return () => watcher.disconnect();
  }, [count]);
  if (events.length === 0) return null;

  const run = Array.from({ length: count }, (_, i) => events[i % events.length]);
  return (
    <div className="wall" ref={wall} aria-hidden="true">
      <div className={isReady ? 'wall-plane ready' : 'wall-plane'} ref={plane}>
        {Array.from({ length: COLUMNS }, (_, column) => (
          <div className="wall-column" key={column}>
            {[...run, ...run].map((_, i, all) => {
              const event = all[(i + column * 2) % run.length];
              return (
                <div className="wall-ticket" key={i} onClick={() => onPick(event)}>
                  <Ticket event={event} taken={ticketsOf(data, event.id).length} />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
