import { useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { DEMO_LOGINS } from './sample-data.js';
import { logOut, resetData, useStore } from './store.js';

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  // A layout effect, because the focus only moves back if close() runs while the dialog is still in the page.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} onCancel={onClose} aria-labelledby="dialog-title">
      <h2 id="dialog-title">{title}</h2>
      {children}
    </dialog>
  );
}

// Asks before something is lost.
export function ConfirmDialog({ title, text, action, keep, onConfirm, onClose }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p>{text}</p>
      <div className="actions">
        <button
          type="button"
          className="button danger"
          onClick={() => {
            onClose();
            onConfirm();
          }}
        >
          {action}
        </button>
        <button type="button" className="button quiet" onClick={onClose}>
          {keep}
        </button>
      </div>
    </Dialog>
  );
}

export function DemoBar() {
  const [asking, setAsking] = useState(false);
  return (
    <div className="demo-bar">
      <p>
        Prototype with made-up students and events. Your changes stay in this browser.{' '}
        <button type="button" className="link" onClick={() => setAsking(true)}>
          Reset sample data
        </button>
      </p>
      {asking && (
        <ConfirmDialog
          title="Reset the sample data?"
          text="Your registrations, check-ins and changed events in this browser are replaced."
          action="Reset sample data"
          keep="Keep my changes"
          onConfirm={resetData}
          onClose={() => setAsking(false)}
        />
      )}
    </div>
  );
}

const PAGES = {
  student: [['/', 'Events'], ['/tickets', 'My tickets']],
  admin: [['/', 'Events'], ['/manage', 'Manage events']],
};

export function Header() {
  const { role } = useStore();
  return (
    <header className="site-header">
      <Link to="/" className="wordmark">
        CampusConnect
      </Link>
      <nav aria-label="Pages">
        {(PAGES[role] ?? [['/', 'Events']]).map(([to, label]) => (
          <NavLink key={to} to={to}>
            {label}
          </NavLink>
        ))}
      </nav>
      {role ? (
        <p>
          <span>{DEMO_LOGINS[role].name}</span>
          <button type="button" className="link" onClick={logOut}>
            Log out
          </button>
        </p>
      ) : (
        <p>
          <NavLink to="/login">Log in</NavLink>
        </p>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <span>CampusConnect</span>
      <a href="https://github.com/Krrish41/CampusConnect">Source code</a>
    </footer>
  );
}

export function Seats({ taken, capacity }) {
  return (
    <div className="seats">
      <span className="seat-bar" aria-hidden="true">
        <span style={{ width: `${Math.min(100, (taken / capacity) * 100)}%` }} />
      </span>
      {taken} of {capacity} seats taken
    </div>
  );
}
