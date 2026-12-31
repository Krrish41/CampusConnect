import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog, Dialog, Seats } from '../components.jsx';
import { byStart, dateOf, deleteEvent, formatDay, hasStarted, saveEvent, setOpen, ticketsOf } from '../rules.js';
import { change, useStore } from '../store.js';
import { useTitle } from '../useTitle.js';

function EventDialog({ event, onClose }) {
  const [error, setError] = useState('');
  const save = (e) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    try {
      change((old, at) => saveEvent(old, event?.id, form, at));
      onClose();
    } catch (problem) {
      setError(problem.message);
    }
  };

  return (
    <Dialog title={event ? 'Edit event' : 'New event'} onClose={onClose}>
      <form onSubmit={save}>
        <label>
          Title
          <input name="title" required maxLength={80} defaultValue={event?.title} />
        </label>
        <label>
          Place
          <input name="venue" required maxLength={80} defaultValue={event?.venue} />
        </label>
        <div className="pair">
          <label>
            Date
            <input name="date" type="date" required min={dateOf(new Date())} defaultValue={event?.date} />
          </label>
          <label>
            Start
            <input name="time" type="time" required defaultValue={event?.time ?? '10:00'} />
          </label>
        </div>
        <label>
          Seats
          <input name="capacity" type="number" min="1" max="5000" required defaultValue={event?.capacity} />
        </label>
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
      </form>
    </Dialog>
  );
}

function EventRow({ event, tickets, isPast, onEdit, onDelete }) {
  const present = tickets.filter((t) => t.present).length;
  return (
    <li>
      <div>
        <h2>{event.title}</h2>
        <p>
          {formatDay(event.date)}, {event.time}, <span className="place">{event.venue}</span>
        </p>
        <Seats taken={tickets.length} capacity={event.capacity} />
        {isPast && (
          <p>
            {present} of {tickets.length} registered students came
          </p>
        )}
        {!isPast && !event.open && <p className="muted">Registration is closed</p>}
      </div>
      <div className="row-actions">
        <Link to={`/manage/${event.id}`} aria-label={`Guest list of ${event.title}`}>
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

export default function Manage() {
  const { data } = useStore();
  const [searchParams] = useSearchParams();
  const [open, setOpenDialog] = useState(null);
  const now = new Date();
  const showPast = searchParams.get('show') === 'past';
  useTitle('Manage events');

  const events = data.events.filter((e) => hasStarted(e, now) === showPast).sort(byStart);
  if (showPast) events.reverse();
  const close = () => setOpenDialog(null);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Manage events</h1>
        <button type="button" className="button" onClick={() => setOpenDialog({ kind: 'edit' })}>
          Add event
        </button>
      </div>
      <nav className="tabs" aria-label="Which events">
        <Link to="/manage" aria-current={showPast ? undefined : 'page'}>
          Coming up
        </Link>
        <Link to="/manage?show=past" aria-current={showPast ? 'page' : undefined}>
          Past
        </Link>
      </nav>
      {events.length === 0 && <p>{showPast ? 'No event has taken place yet.' : 'No event is planned. Add the first one.'}</p>}
      <ul className="event-list">
        {events.map((event) => (
          <EventRow
            key={event.id}
            event={event}
            tickets={ticketsOf(data, event.id)}
            isPast={showPast}
            onEdit={() => setOpenDialog({ kind: 'edit', event })}
            onDelete={() => setOpenDialog({ kind: 'delete', event })}
          />
        ))}
      </ul>
      {open?.kind === 'edit' && <EventDialog event={open.event} onClose={close} />}
      {open?.kind === 'delete' && (
        <ConfirmDialog
          title={`Delete ${open.event.title}?`}
          text={`The ${ticketsOf(data, open.event.id).length} tickets for it are deleted, too. This can’t be undone.`}
          action="Delete event"
          keep="Keep event"
          onConfirm={() => change((old, at) => deleteEvent(old, open.event.id, at))}
          onClose={close}
        />
      )}
    </div>
  );
}
