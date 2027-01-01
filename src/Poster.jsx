import { useLayoutEffect } from 'react';
import { Link, useViewTransitionState } from 'react-router-dom';
import { shareIn } from './motion.js';
import { pictureOf, stillOf } from './pictures.js';
import { forget, prepare, sheetOf, VIEWS } from './sheets.js';
import { dayParts, WideTitle } from './Ticket.jsx';
import { stockOf } from './ticket-art.js';
import { wantsStillness } from './useShine.js';

// Shows one of the 15 views of the thing, from -1 (looks to the left) to 1.
function turnTo(canvas, side, state) {
  const sheet = sheetOf(canvas.dataset.sheet);
  const view = Math.round(((side + 1) / 2) * (VIEWS.count - 1));
  if (!sheet || (state.sheet === sheet && state.view === view)) return;
  const { size, picture } = sheet;
  if (canvas.width !== size) canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, size, size);
  context.drawImage(picture, (view % VIEWS.across) * size, Math.floor(view / VIEWS.across) * size, size, size, 0, 0, size, size);
  canvas.classList.add('drawn');
  Object.assign(state, { sheet, view });
}

// Lets the things on all posters inside `ref` look at the pointer. Without a pointer they turn while the page is
// scrolled. Until its picture is prepared, a poster shows a still one. `key` changes when there are other posters.
export function useTurning(ref, key) {
  useLayoutEffect(() => {
    const scope = ref.current;
    if (!scope) return;
    const isStill = wantsStillness();
    const things = new Map();
    const pointer = { x: null };
    let frame = 0;
    let last = 0;
    const show = (canvas) => {
      const state = things.get(canvas);
      if (state) turnTo(canvas, state.side, state);
    };
    const clear = (canvas) => {
      canvas.width = 0;
      canvas.classList.remove('drawn');
    };
    // Two events may have the same picture.
    const release = (canvas) => {
      clear(canvas);
      const { sheet } = canvas.dataset;
      if (![...things.keys()].some((other) => other.dataset.sheet === sheet)) forget(sheet);
    };
    // As many pixels as the screen shows, but not more than the file has.
    const request = async (canvas) => {
      const size = Math.min(VIEWS.pixels, Math.ceil(canvas.offsetWidth * Math.min(devicePixelRatio, 2)));
      if (!size) return;
      if (!(sheetOf(canvas.dataset.sheet)?.size >= size)) await prepare(canvas.dataset.sheet, size);
      if (!things.has(canvas)) return release(canvas);
      show(canvas);
      start();
    };
    const watcher = new IntersectionObserver(
      (entries) => {
        // What is in view comes first.
        const distance = ({ boundingClientRect: box }) => Math.abs(box.top + box.height / 2 - innerHeight / 2);
        for (const { target, isIntersecting } of entries.sort((a, b) => distance(a) - distance(b))) {
          if (isIntersecting) {
            if (!things.has(target)) things.set(target, { side: 0 });
            request(target);
          } else if (things.delete(target)) release(target);
        }
        start();
      },
      // On a large screen this is the whole programme. A phone prepares what comes next.
      { rootMargin: innerWidth < 700 ? '50% 0px' : '200% 0px' }
    );
    scope.querySelectorAll('canvas.thing').forEach((canvas) => {
      clear(canvas);
      if (sheetOf(canvas.dataset.sheet)) turnTo(canvas, 0, {}); // back from another page
      watcher.observe(canvas);
    });

    const draw = (time) => {
      const share = shareIn(time - last, 0.14);
      last = time;
      let isResting = true;
      const places = [...things].map(([canvas, state]) => [canvas, state, canvas.getBoundingClientRect()]);
      for (const [canvas, state, box] of places) {
        if (!state.sheet) continue; // the still picture doesn't turn
        const middle = [box.left + box.width / 2, box.top + box.height / 2];
        const wanted = pointer.x === null ? (innerHeight / 2 - middle[1]) / innerHeight : (pointer.x - middle[0]) / (innerWidth * 0.45);
        const goal = Math.max(-1, Math.min(1, wanted));
        state.side += (goal - state.side) * share;
        show(canvas);
        canvas.parentElement.style.setProperty('--side', state.side.toFixed(3));
        if (Math.abs(goal - state.side) > 0.01) isResting = false;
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
    const resize = () => things.forEach((_, canvas) => request(canvas));
    addEventListener('pointermove', point, { passive: true });
    addEventListener('scroll', start, { passive: true });
    addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      removeEventListener('pointermove', point);
      removeEventListener('scroll', start);
      removeEventListener('resize', resize);
    };
  }, [ref, key]);
}

// `isNear`: only the still picture, in a form. On the posters of the programme, `useTurning` draws over it.
export function Thing({ picture, isNear }) {
  const style = { '--still': `url("${stillOf(picture)}")` };
  if (isNear) return <div className="thing near" style={style} />;
  return <canvas className="thing" data-sheet={pictureOf(picture)} style={style} width="0" height="0" aria-hidden="true" />;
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
