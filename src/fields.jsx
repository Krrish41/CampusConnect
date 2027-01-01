// Own fields for date, time and numbers. All of them work with the keyboard, by touch and with a screen reader.
import { useEffect, useId, useRef, useState } from 'react';
import { dateOf, formatDay } from './rules.js';

const monthName = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });
const WEEKDAYS = [['Mon', 'Monday'], ['Tue', 'Tuesday'], ['Wed', 'Wednesday'], ['Thu', 'Thursday'], ['Fri', 'Friday'], ['Sat', 'Saturday'], ['Sun', 'Sunday']];
const KEYS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const at = (date) => new Date(`${date}T00:00`);
const plusDays = (date, days) => {
  const day = at(date);
  return dateOf(new Date(day.getFullYear(), day.getMonth(), day.getDate() + days));
};
const plusMonths = (date, months) => {
  const day = at(date);
  const last = new Date(day.getFullYear(), day.getMonth() + months + 1, 0).getDate();
  return dateOf(new Date(day.getFullYear(), day.getMonth() + months, Math.min(day.getDate(), last)));
};

// One month. `dayOf(date)` returns what a day shows: { className, label, isDisabled, children }.
export function Calendar({ start, selected, onPick, dayOf, hasFocus }) {
  const [active, setActive] = useState(start);
  const grid = useRef(null);
  const wantsFocus = useRef(hasFocus);
  useEffect(() => {
    if (wantsFocus.current) grid.current.querySelector('[tabindex="0"]').focus();
    wantsFocus.current = false;
  }, [active]);

  const first = `${active.slice(0, 8)}01`;
  const offset = (at(first).getDay() + 6) % 7;
  const length = at(plusDays(plusMonths(first, 1), -1)).getDate();
  const days = Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, i) =>
    i < offset || i >= offset + length ? null : plusDays(first, i - offset)
  );
  const move = (e) => {
    const next = e.key in KEYS ? plusDays(active, KEYS[e.key]) : e.key === 'PageUp' ? plusMonths(active, -1) : e.key === 'PageDown' ? plusMonths(active, 1) : null;
    if (!next) return;
    e.preventDefault();
    wantsFocus.current = true;
    setActive(next);
  };

  return (
    <div className="calendar">
      <div className="calendar-head">
        <button type="button" className="step" onClick={() => setActive(plusMonths(active, -1))} aria-label="Previous month">
          <span className="arrow back" />
        </button>
        <p aria-live="polite">{monthName.format(at(first))}</p>
        <button type="button" className="step" onClick={() => setActive(plusMonths(active, 1))} aria-label="Next month">
          <span className="arrow" />
        </button>
      </div>
      <table ref={grid} onKeyDown={move}>
        <thead>
          <tr>
            {WEEKDAYS.map(([short, long]) => (
              <th key={short} scope="col" abbr={long}>
                {short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: days.length / 7 }, (_, week) => (
            <tr key={week}>
              {days.slice(week * 7, week * 7 + 7).map((date, i) => {
                if (!date) return <td key={i} />;
                const { className = '', label = formatDay(date), isDisabled, children } = dayOf(date);
                return (
                  <td key={i}>
                    <button
                      type="button"
                      className={`day ${className}`}
                      tabIndex={date === active ? 0 : -1}
                      aria-disabled={isDisabled || undefined}
                      aria-pressed={selected === undefined ? undefined : date === selected}
                      aria-label={label}
                      onClick={() => {
                        setActive(date);
                        if (!isDisabled) onPick(date);
                      }}
                    >
                      <span>{at(date).getDate()}</span>
                      {children}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// A button that opens a panel below itself. Esc and a click outside close it.
function PanelField({ label, text, children }) {
  const [isOpen, setOpen] = useState(false);
  const field = useRef(null);
  const button = useRef(null);
  const id = useId();
  const close = () => {
    setOpen(false);
    button.current.focus();
  };
  useEffect(() => {
    if (!isOpen) return;
    field.current.querySelector('.panel')?.scrollIntoView({ block: 'nearest' });
    const outside = (e) => !field.current.contains(e.target) && setOpen(false);
    addEventListener('pointerdown', outside);
    return () => removeEventListener('pointerdown', outside);
  }, [isOpen]);
  const escape = (e) => {
    if (e.key !== 'Escape' || !isOpen) return;
    e.preventDefault(); // the dialog around it stays open
    e.stopPropagation();
    close();
  };
  return (
    <div className={isOpen ? 'field open' : 'field'} ref={field} onKeyDown={escape}>
      <span id={id}>{label}</span>
      <button type="button" className="field-button" ref={button} aria-expanded={isOpen} aria-labelledby={`${id} ${id}-value`} onClick={() => setOpen(!isOpen)}>
        <span id={`${id}-value`}>{text}</span>
        <span className="arrow down" />
      </button>
      {isOpen && (
        <div className="panel" role="group" aria-labelledby={id}>
          {children(close)}
        </div>
      )}
    </div>
  );
}

export function DateField({ label, value, min, onChange }) {
  return (
    <PanelField label={label} text={value ? formatDay(value) : 'Choose a day'}>
      {(close) => (
        <Calendar
          start={value || min}
          selected={value}
          hasFocus
          onPick={(date) => {
            onChange(date);
            close();
          }}
          dayOf={(date) => ({ isDisabled: date < min })}
        />
      )}
    </PanelField>
  );
}

const HOURS = Array.from({ length: 18 }, (_, i) => String(i + 6).padStart(2, '0'));
const MINUTES = ['00', '15', '30', '45'];

export function TimeField({ label, value, onChange }) {
  const [hour, minute] = value.split(':');
  const choices = (name, list, current, pick) => (
    <div className={`choices ${name.toLowerCase()}`} role="group" aria-label={name}>
      {list.map((n) => (
        <button key={n} type="button" aria-pressed={n === current} onClick={() => pick(n)}>
          {n}
        </button>
      ))}
    </div>
  );
  return (
    <PanelField label={label} text={value}>
      {(close) => (
        <>
          {choices('Hour', HOURS, hour, (n) => onChange(`${n}:${minute}`))}
          {choices('Minute', MINUTES, minute, (n) => {
            onChange(`${hour}:${n}`);
            close();
          })}
        </>
      )}
    </PanelField>
  );
}

export function NumberField({ label, value, step = 1, min, max, onChange }) {
  const id = useId();
  const by = (n) => onChange(String(Math.max(min, Math.min(max, (Number(value) || 0) + n))));
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="stepper">
        <button type="button" className="step" onClick={() => by(-step)} aria-label={`${label}: ${step} fewer`}>
          <span className="minus" />
        </button>
        <input id={id} inputMode="numeric" required value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="step" onClick={() => by(step)} aria-label={`${label}: ${step} more`}>
          <span className="minus plus" />
        </button>
      </div>
    </div>
  );
}
