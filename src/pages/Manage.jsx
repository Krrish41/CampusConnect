import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog, Dialog } from '../components.jsx';
import { Calendar, DateField, NumberField, TimeField } from '../fields.jsx';
import { PICTURES } from '../pictures.js';
import { PosterFace, Thing } from '../Poster.jsx';
import { byStart, dateOf, deleteEvent, formatDay, hasStarted, nextEventId, saveEvent, setOpen, ticketsOf } from '../rules.js';
import { change, useStore } from '../store.js';
import { Ticket } from '../Ticket.jsx';
import { stockOf } from '../ticket-art.js';
import { useShine, wantsStillness } from '../useShine.js';
import { useTitle } from '../useTitle.js';

const NEW = { title: '', about: '', venue: '', time: '18:00', capacity: '40', picture: 'megaphone' };

// The form beside the poster that it makes.
function EventDialog({ event, id, date, onSaved, onClose }) {
  const today = dateOf(new Date());
  const [form, setForm] = useState({ ...NEW, date, ...event, capacity: String(event?.capacity ?? NEW.capacity) });
  const [error, setError] = useState('');
  const set = (key) => (value) => setForm((old) => ({ ...old, [key]: value }));
  const typed = (key) => ({ value: form[key], onChange: (e) => set(key)(e.target.value) });
  const save = (e) => {
    e.preventDefault();
    try {
      change((old, at) => saveEvent(old, event?.id, form, at));
      onSaved();
    } catch (problem) {
      setError(problem.message);
    }
  };
  const seats = Number(form.capacity);

  return (
    <Dialog title={event ? 'Edit event' : 'New event'} className="event-dialog" hasForm onClose={onClose}>
      <form noValidate onSubmit={save}>
        <div className="poster-place" aria-hidden="true">
          <div className={`poster stock-${stockOf({ id })}`}>
            <PosterFace
              event={{ ...form, title: form.title.trim() || 'Your event', venue: form.venue || 'Where?', date: form.date || today }}
              note={seats > 0 ? `${seats} seats` : 'How many seats?'}
              isNear
            />
          </div>
        </div>
        <div className="event-fields">
          <label>
            Title
            <input required maxLength={80} {...typed('title')} />
          </label>
          <label>
            Place
            <input required maxLength={80} {...typed('venue')} />
          </label>
          <label>
            What is it about?
            <input maxLength={140} {...typed('about')} />
          </label>
          <DateField label="Date" value={form.date} min={today} onChange={set('date')} />
          <div className="pair">
            <TimeField label="Start" value={form.time} onChange={set('time')} />
            <NumberField label="Seats" value={form.capacity} min={1} max={5000} step={10} onChange={set('capacity')} />
          </div>
          <fieldset className="pictures">
            <legend>Picture</legend>
            {PICTURES.map(([name, label]) => (
              <label key={name}>
                <input type="radio" name="picture" checked={form.picture === name} onChange={() => set('picture')(name)} />
                <Thing picture={name} isNear />
                <span className="hidden">{label}</span>
              </label>
            ))}
          </fieldset>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button className="button">Save event</button>
            <button type="button" className="button quiet" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}

// `news`: what was just saved.
function ManagedEvent({ event, tickets, isPast, news, onEdit, onDelete }) {
  const present = tickets.filter((t) => t.present).length;
  const [part, whole] = isPast ? [present, tickets.length] : [tickets.length, event.capacity];
  return (
    <li id={`event-${event.id}`} className={`managed stock-${stockOf(event)}${news ? ' just-saved' : ''}`}>
      <div className="ticket-width">
        <Ticket event={event} tickets={tickets} titleAs="h3" isTorn={isPast} />
      </div>
      {news && <p className="done">{news}</p>}
      <div className="meter" aria-hidden="true">
        <i style={{ scale: `${whole ? part / whole : 0} 1` }} />
      </div>
      <p>
        {isPast ? `${present} of ${tickets.length} registered students came` : `${tickets.length} of ${event.capacity} seats taken`}
        {!isPast && !event.open && <span className="muted">. Registration is closed</span>}
      </p>
      <div className="managed-actions">
        <Link to={`/manage/${event.id}`} viewTransition aria-label={`Guest list of ${event.title}`}>
          Guest list
        </Link>
        {!isPast && (
          <>
            <button type="button" className="link" onClick={onEdit} aria-label={`Edit ${event.title}`}>
              Edit
            </button>
            <button
              type="button"
              className="link"
              onClick={() => change((old, at) => setOpen(old, event.id, !event.open, at))}
              aria-label={`${event.open ? 'Close' : 'Open'} registration for ${event.title}`}
            >
              {event.open ? 'Close registration' : 'Open registration'}
            </button>
            <button type="button" className="link" onClick={onDelete} aria-label={`Delete ${event.title}`}>
              Delete
            </button>
          </>
        )}
      </div>
    </li>
  );
}

const lostTickets = (n) =>
  n === 0 ? 'Nobody has a ticket for it yet.' : n === 1 ? 'The one ticket for it is deleted too.' : `The ${n} tickets for it are deleted too.`;

// The event whose door opens next.
function NextDoor({ event, tickets, today }) {
  const present = tickets.filter((t) => t.present).length;
  const isToday = event.date === today;
  return (
    <div className="next-door">
      <h2>{isToday ? `The door is open today until midnight` : `The next door opens on ${formatDay(event.date)}`}</h2>
      <div className="ticket-width">
        <Ticket event={event} tickets={tickets} />
      </div>
      <p>{isToday ? `${present} of ${tickets.length} guests of ${event.title} are in the hall.` : `${tickets.length} ${tickets.length === 1 ? 'guest has' : 'guests have'} a ticket for ${event.title}.`}</p>
      <Link className="button" to={`/manage/${event.id}`} viewTransition>
        {isToday ? 'Check guests in' : 'See who is coming'}
      </Link>
    </div>
  );
}

export default function Manage() {
  const { data } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [dialog, setDialog] = useState(null);
  const [saved, setSaved] = useState(null);
  const scope = useRef(null);
  useShine(scope);
  const now = new Date();
  const today = dateOf(now);
  const showPast = searchParams.get('show') === 'past';
  useTitle('Manage events');

  const events = data.events.filter((e) => hasStarted(e, now) === showPast).sort(byStart);
  if (showPast) events.reverse();
  const next = data.events.filter((e) => e.date >= today).sort(byStart)[0];
  const openDialog = (next) => {
    setSaved(null);
    setDialog(next);
  };
  const close = () => setDialog(null);
  const onDay = (date) => data.events.filter((e) => e.date === date).sort(byStart);

  const showTicket = (id, isPast) => {
    setSearchParams(isPast ? { show: 'past' } : {}, { replace: true, preventScrollReset: true });
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const place = document.getElementById(`event-${id}`);
        place?.scrollIntoView({ block: 'center', behavior: wantsStillness() ? 'auto' : 'smooth' });
        place?.querySelector('a').focus({ preventScroll: true });
      })
    );
  };
  // A day with an event leads to its ticket, a free day to a new event.
  const pickDay = (date) => {
    const [event] = onDay(date);
    if (event) showTicket(event.id, hasStarted(event, now));
    else openDialog({ kind: 'edit', date });
  };
  const editedId = dialog?.event?.id ?? nextEventId(data);
  const finish = () => {
    close();
    setSaved({ id: editedId, text: dialog.event ? 'Your changes are saved.' : 'Saved. Students can take their seats now.' });
    showTicket(editedId, false);
  };
  const dayOf = (date) => {
    const list = onDay(date);
    return {
      className: `${list.length ? 'has-event' : ''} ${date === today ? 'today' : ''}`,
      isDisabled: !list.length && date < today,
      label: list.length ? `${formatDay(date)}: ${list.map((e) => e.title).join(', ')}` : `${formatDay(date)}${date < today ? '' : ', add an event'}`,
      children: list.map((e) => (
        <b key={e.id} className={`stock-${stockOf(e)}`}>
          {e.title}
        </b>
      )),
    };
  };

  return (
    <div className="page" ref={scope}>
      <div className="page-head">
        <h1 className="title">Manage events</h1>
        <button type="button" className="button" onClick={() => openDialog({ kind: 'edit' })}>
          Add event
        </button>
      </div>
      <section className="office" aria-label="Calendar">
        <Calendar start={today} onPick={pickDay} dayOf={dayOf} />
        {next && <NextDoor event={next} tickets={ticketsOf(data, next.id)} today={today} />}
      </section>
      <nav className="tabs" aria-label="Which events">
        <Link to="/manage" preventScrollReset aria-current={showPast ? undefined : 'page'}>
          Coming up
        </Link>
        <Link to="/manage?show=past" preventScrollReset aria-current={showPast ? 'page' : undefined}>
          Past
        </Link>
      </nav>
      {events.length === 0 && <p>{showPast ? 'No event has taken place yet.' : 'No event is planned. Add the first one.'}</p>}
      <ul className="managed-list">
        {events.map((event) => (
          <ManagedEvent
            key={event.id}
            event={event}
            tickets={ticketsOf(data, event.id)}
            isPast={showPast}
            news={saved?.id === event.id ? saved.text : ''}
            onEdit={() => openDialog({ kind: 'edit', event })}
            onDelete={() => openDialog({ kind: 'delete', event })}
          />
        ))}
      </ul>
      <p role="status" className="hidden">
        {saved?.text}
      </p>
      {dialog?.kind === 'edit' && <EventDialog event={dialog.event} id={editedId} date={dialog.date ?? ''} onSaved={finish} onClose={close} />}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title={`Delete ${dialog.event.title}?`}
          text={`${lostTickets(ticketsOf(data, dialog.event.id).length)} This can’t be undone.`}
          action="Delete event"
          keep="Keep event"
          onConfirm={() => change((old, at) => deleteEvent(old, dialog.event.id, at))}
          onClose={close}
        />
      )}
    </div>
  );
}
