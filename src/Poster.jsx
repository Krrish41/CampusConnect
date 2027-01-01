import { useEffect } from 'react';
import { Link, useViewTransitionState } from 'react-router-dom';
import { shareIn } from './motion.js';
import { pictureOf } from './pictures.js';
import { dayParts, WideTitle } from './Ticket.jsx';
import { stockOf } from './ticket-art.js';
import { wantsStillness } from './useShine.js';

const VIEWS = { across: 5, down: 3, count: 15 };

// Shows one of the 15 views of the thing, from -1 (looks to the left) to 1.
function turnTo(element, side) {
  const view = Math.round(((side + 1) / 2) * (VIEWS.count - 1));
  const column = view % VIEWS.across;
  const row = Math.floor(view / VIEWS.across);
  element.style.backgroundPosition = `${(column / (VIEWS.across - 1)) * 100}% ${(row / (VIEWS.down - 1)) * 100}%`;
}

// Shows a picture after it is decoded, so that the page does not stop for it while it scrolls.
function bring(thing) {
  const image = new Image();
  image.src = thing.style.getPropertyValue('--sheet').slice(5, -2);
  const show = () => thing.classList.add('near');
  image.decode().then(show, show);
}

// Lets the things on all posters inside `ref` look at the pointer. Without a pointer they turn while the page is
// scrolled. Pictures load when they are nearly in view. `key` changes when there are other posters.
export function useTurning(ref, key) {
  useEffect(() => {
    const scope = ref.current;
    if (!scope) return;
    const isStill = wantsStillness();
    const sides = new Map();
    const pointer = { x: null };
    let frame = 0;
    let last = 0;
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) {
            if (!sides.has(target)) bring(target);
            sides.set(target, sides.get(target) ?? 0);
          } else sides.delete(target);
        }
        start();
      },
      { rootMargin: '500px 0px' }
    );
    scope.querySelectorAll('.thing').forEach((thing) => watcher.observe(thing));

    const draw = (time) => {
      const share = shareIn(time - last, 0.14);
      last = time;
      let isResting = true;
      const places = [...sides.keys()].map((thing) => [thing, thing.getBoundingClientRect()]);
      for (const [thing, box] of places) {
        const middle = [box.left + box.width / 2, box.top + box.height / 2];
        const wanted = pointer.x === null ? (innerHeight / 2 - middle[1]) / innerHeight : (pointer.x - middle[0]) / (innerWidth * 0.45);
        const goal = Math.max(-1, Math.min(1, wanted));
        const side = sides.get(thing) + (goal - sides.get(thing)) * share;
        sides.set(thing, side);
        turnTo(thing, side);
        thing.parentElement.style.setProperty('--side', side.toFixed(3));
        if (Math.abs(goal - side) > 0.01) isResting = false;
      }
      frame = isResting ? 0 : requestAnimationFrame(draw);
    };
    const start = () => {
      if (frame || isStill) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const point = (e) => {
      pointer.x = e.pointerType === 'touch' ? null : e.clientX;
      start();
    };
    addEventListener('pointermove', point, { passive: true });
    addEventListener('scroll', start, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      removeEventListener('pointermove', point);
      removeEventListener('scroll', start);
    };
  }, [ref, key]);
}

export function Thing({ picture, isNear }) {
  return <div className={isNear ? 'thing near' : 'thing'} style={{ '--sheet': `url("${pictureOf(picture)}")` }} />;
}

export function PosterFace({ event, note, isNear }) {
  const date = dayParts(event.date);
  return (
    <>
      <WideTitle as="h3">{event.title}</WideTitle>
      <Thing picture={event.picture} isNear={isNear} />
      <div className="poster-foot">
        <p className="poster-day">
          {date.day} <span>{date.month}</span>
        </p>
        <p>
          {date.weekday}, {event.time}
          <br />
          {event.venue}
          <br />
          <strong>{note}</strong>
        </p>
      </div>
    </>
  );
}

export default function Poster({ event, note, isWide }) {
  const to = `/events/${event.id}`;
  const isOpening = useViewTransitionState(to);
  return (
    <li className={isWide ? 'poster-place wide' : 'poster-place'}>
      <Link to={to} viewTransition className={`poster stock-${stockOf(event)}`} style={isOpening ? { viewTransitionName: 'poster' } : undefined}>
        <PosterFace event={event} note={note} />
      </Link>
    </li>
  );
}
