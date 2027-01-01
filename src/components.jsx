import { useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { longestWord, useTitleFont } from './fit-title.js';
import { DEMO_LOGINS } from './sample-data.js';
import { logOut, resetData, useStore } from './store.js';

// The title of an event as the heading of a page. Its letters get smaller before a word breaks.
export function PageTitle({ className = 'title', children }) {
  useTitleFont();
  return (
    <h1 className={`${className} fitted`}>
      <span style={{ '--longest': longestWord(children) }}>{children}</span>
    </h1>
  );
}

// A click beside it closes a dialog, but not one with a form, because the text in it would be lost.
export function Dialog({ title, className, hasForm, onClose, children }) {
  const ref = useRef(null);
  // A layout effect, because the focus only moves back if close() runs while the dialog is still in the page.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const beside = (e) => {
    const box = ref.current.getBoundingClientRect();
    const isInside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    if (e.target === ref.current && !isInside && !hasForm) onClose();
  };
  return (
    <dialog ref={ref} className={className} onCancel={onClose} onPointerDown={beside} aria-labelledby="dialog-title">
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

const PAGES = {
  student: [['/', 'Events'], ['/tickets', 'My tickets']],
  admin: [['/', 'Events'], ['/manage', 'Manage events']],
};

export function Header() {
  const { role } = useStore();
  const navigate = useNavigate();
  const leave = async () => {
    await navigate('/'); // first away from the pages that need the login
    logOut();
  };
  return (
    <header className="site-header">
      <Link to="/" viewTransition className="wordmark">
        CampusConnect
      </Link>
      <nav aria-label="Pages">
        {(PAGES[role] ?? [['/', 'Events']]).map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '/'} viewTransition>
            {label}
          </NavLink>
        ))}
      </nav>
      {role ? (
        <p>
          <span>{DEMO_LOGINS[role].name}</span>
          <button type="button" className="link" onClick={leave}>
            Log out
          </button>
        </p>
      ) : (
        <p>
          <NavLink to="/login" viewTransition>
            Log in
          </NavLink>
        </p>
      )}
    </header>
  );
}

export function Footer() {
  const [asking, setAsking] = useState(false);
  return (
    <footer className="site-footer">
      <p>A prototype with made-up students and events. What you change stays in this browser.</p>
      <div>
        <button type="button" className="link" onClick={() => setAsking(true)}>
          Reset sample data
        </button>
        <a href="https://github.com/Krrish41/CampusConnect">Source code</a>
      </div>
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
    </footer>
  );
}
