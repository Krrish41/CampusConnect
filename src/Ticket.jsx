import { useRef } from 'react';
import { fitTitle, useTitleFont } from './fit-title.js';
import { PLAN_BOX, seatPlan, stockOf } from './ticket-art.js';
import { useShine, wantsStillness } from './useShine.js';

export function SeatPlan({ event, taken }) {
  const { free, mask } = seatPlan(event, taken);
  return (
    <div className="seat-plan" aria-hidden="true">
      <svg viewBox={PLAN_BOX}>
        <path d={free} />
      </svg>
      <div className="foil" style={{ maskImage: mask }}>
        <div className="shine" />
      </div>
    </div>
  );
}

const month = new Intl.DateTimeFormat('en-IN', { month: 'short' });
const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });

function Title({ as: Tag = 'p', children }) {
  useTitleFont();
  return (
    <Tag className="wide-title">
      {fitTitle(children).map(({ text, size, wdth }) => (
        <span key={text} style={{ fontSize: `${size}em`, fontVariationSettings: `'wdth' ${wdth}` }}>
          {text}{' '}
        </span>
      ))}
    </Tag>
  );
}

export function Ticket({ event, taken, titleAs, name, isTorn, stubRef, stubProps }) {
  const day = new Date(`${event.date}T00:00`);
  return (
    <div className={`ticket stock-${stockOf(event)}${isTorn ? ' torn' : ''}`}>
      <div className="ticket-body">
        <Title as={titleAs}>{event.title}</Title>
        <div className="ticket-foot">
          <p>
            {name && (
              <>
                <strong>{name}</strong>
                <br />
              </>
            )}
            {event.venue}
            <br />
            {weekday.format(day)}, {event.time}
          </p>
          <SeatPlan event={event} taken={taken} />
        </div>
      </div>
      <div className="ticket-stub" ref={stubRef} {...stubProps}>
        <span className="stub-day">{day.getDate()}</span>
        <span className="stub-month">{month.format(day)}</span>
        <div className="foil">
          <div className="shine" />
        </div>
      </div>
    </div>
  );
}

const TEAR_AT = 90; // pixels

// A ticket whose stub comes off when it is pulled far enough. `onTear` checks the ticket in.
export function TearTicket({ onTear, ...props }) {
  const scope = useRef(null);
  const stub = useRef(null);
  const start = useRef(null);
  useShine(scope);

  const pull = (x, y) => {
    const far = Math.min(1, Math.hypot(x, y) / TEAR_AT);
    stub.current.style.transform = x || y ? `translate(${x * 0.45}px, ${y * 0.45}px) rotate(${far * 11}deg)` : '';
    return far;
  };
  const tear = async () => {
    const from = getComputedStyle(stub.current).transform;
    if (!wantsStillness()) {
      await stub.current.animate(
        [{ transform: from }, { transform: 'translate(46px, -14px) rotate(16deg)', offset: 0.45 }, { transform: 'translate(1.4em, 0.7em) rotate(6deg)' }],
        { duration: 520, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
      ).finished;
    }
    if (stub.current) stub.current.style.transform = '';
    onTear();
  };

  const stubProps = onTear && {
    onPointerDown: (e) => {
      start.current = [e.clientX, e.clientY];
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.classList.add('held');
    },
    onPointerMove: (e) => {
      if (!start.current) return;
      if (pull(e.clientX - start.current[0], e.clientY - start.current[1]) < 1) return;
      start.current = null;
      tear();
    },
    onPointerUp: (e) => {
      e.currentTarget.classList.remove('held');
      if (start.current) pull(0, 0);
      start.current = null;
    },
    onPointerCancel: (e) => {
      e.currentTarget.classList.remove('held');
      if (start.current) pull(0, 0);
      start.current = null;
    },
  };

  return (
    <>
      <div ref={scope} className={onTear ? 'can-tear' : undefined}>
        <Ticket {...props} stubRef={stub} stubProps={stubProps} />
      </div>
      {onTear && (
        <button type="button" className="button" onClick={tear} aria-label={`Tear off the stub for ${props.event.title}`}>
          Tear off the stub
        </button>
      )}
    </>
  );
}
