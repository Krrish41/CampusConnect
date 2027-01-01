import { useState } from 'react';
import { fitTitle, longestWord, useTitleFont } from './fit-title.js';
import { qrPath } from './qr.js';
import { PLAN_BOX, seatPlan, stockOf } from './ticket-art.js';

export function SeatPlan({ event, tickets, own }) {
  const plan = seatPlan(event, tickets, own);
  return (
    <div className="seat-plan" aria-hidden="true">
      <svg viewBox={PLAN_BOX}>
        <path d={plan.free} />
      </svg>
      <div className="foil" style={{ maskImage: plan.mask }}>
        <div className="shine" />
      </div>
      {own && (
        <svg viewBox={PLAN_BOX} className="own-seat">
          <path d={plan.own} />
        </svg>
      )}
    </div>
  );
}

export function QrCode({ code, label }) {
  const { width, path } = qrPath(code);
  return (
    <svg className="qr" viewBox={`0 0 ${width} ${width}`} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <rect width={width} height={width} fill="#fff" />
      <path d={path} />
    </svg>
  );
}

const month = new Intl.DateTimeFormat('en-IN', { month: 'short' });
const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
export const dayParts = (date) => {
  const day = new Date(`${date}T00:00`);
  return { day: day.getDate(), month: month.format(day), weekday: weekday.format(day) };
};

// A long place gets smaller letters. `room`: how many of them fit at full size. `lines`: what is longer is cut.
export function Venue({ name, room, lines }) {
  return (
    <span className="venue" style={{ '--size': Math.min(1, Math.sqrt(room / name.length)).toFixed(2), WebkitLineClamp: lines }}>
      {name}
    </span>
  );
}

export function WideTitle({ as: Tag = 'p', children }) {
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

// `ticket` is the ticket of a guest. Without it this is the ticket of the event, as on the wall of the first page.
export function Ticket({ event, tickets, titleAs, name, ticket, isTorn }) {
  const date = dayParts(event.date);
  return (
    <div className={`ticket stock-${stockOf(event)}${isTorn ? ' torn' : ''}`}>
      <div className="ticket-body">
        <WideTitle as={titleAs}>{event.title}</WideTitle>
        <div className="ticket-foot">
          <p>
            {name && (
              <>
                <strong>{name}</strong>
                <br />
              </>
            )}
            <Venue name={event.venue} {...(ticket ? { room: 24, lines: 4 } : { room: 40, lines: 5 })} />
            {date.weekday}, {event.time}
            {ticket && (
              <>
                <br />
                <strong>Seat {ticket.seat}</strong>
              </>
            )}
          </p>
          <SeatPlan event={event} tickets={tickets} own={ticket?.seat} />
        </div>
      </div>
      <div className="ticket-stub">
        <span className="stub-day">{date.day}</span>
        <span className="stub-month">{date.month}</span>
        {ticket ? (
          <QrCode code={ticket.code} />
        ) : (
          <div className="foil">
            <div className="shine" />
          </div>
        )}
      </div>
    </div>
  );
}

function TicketBack({ event, ticket }) {
  useTitleFont();
  return (
    <div className={`ticket ticket-back stock-${stockOf(event)}`}>
      <QrCode code={ticket.code} label={`QR code with the ticket code ${ticket.code}`} />
      <div>
        <p className="back-code" style={{ '--longest': longestWord(ticket.code) }}>
          {ticket.code}
        </p>
        <p>
          Seat {ticket.seat}
          <Venue name={event.venue} room={36} lines={5} />
        </p>
        <p className="back-note">One person, one seat. The reader at the door keeps the stub.</p>
      </div>
    </div>
  );
}

// A ticket in the hand: it leans with the pointer, and a click turns it over to the large code.
export function HeldTicket({ isActive = true, ...props }) {
  const [isTurned, setTurned] = useState(false);
  const label = isTurned ? 'Turn the ticket back' : 'Turn over to the large code';
  return (
    <div className={`held-ticket${isTurned ? ' turned' : ''}`}>
      <div className="held-sides" onClick={() => isActive && setTurned(!isTurned)}>
        <div className="held-front" inert={isTurned}>
          <Ticket {...props} isTorn={props.ticket.present} />
        </div>
        <div className="held-back" inert={!isTurned}>
          <TicketBack event={props.event} ticket={props.ticket} />
        </div>
      </div>
      {isActive && (
        <button type="button" className="link" onClick={() => setTurned(!isTurned)}>
          {label}
        </button>
      )}
    </div>
  );
}
