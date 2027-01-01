import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { DEMO_LOGINS } from '../sample-data.js';
import { logIn, useStore } from '../store.js';
import { wantsStillness } from '../useShine.js';
import { useTitle } from '../useTitle.js';

const START = { student: '/tickets', admin: '/manage' };
const ROLES = [
  ['student', 'Student', 'butter', 'Choose seats, hold your tickets, go through the door.'],
  ['admin', 'Admin', 'sky', 'Plan events, check the tickets, watch the hall fill up.'],
];
const TEAR = 520; // milliseconds

export default function Login() {
  const { role } = useStore();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [torn, setTorn] = useState(null);
  useTitle('Log in');

  // To the page that asked for the login, or to the first page of the role.
  if (role && (!state?.needs || state.needs === role)) {
    return <Navigate to={state?.from ?? START[role]} replace state={state?.take ? { take: state.take } : null} />;
  }

  const enter = (mail, word) => {
    if (!mail.trim()) return setError('Type your email.');
    if (!word) return setError('Type your password.');
    const next = logIn(mail, word);
    if (!next) setError('Email or password is wrong.');
    else if (state?.needs && state.needs !== next) navigate(START[next], { replace: true });
  };
  const submit = (event) => {
    event.preventDefault();
    enter(email, password);
  };
  const enterAs = (key) => {
    if (torn) return;
    setTorn(key);
    setTimeout(() => enter(DEMO_LOGINS[key].email, DEMO_LOGINS[key].password), wantsStillness() ? 0 : TEAR);
  };

  return (
    <div className="page">
      <h1 className="title">Who is coming in?</h1>
      {state?.take ? (
        <p>Log in as a student to take seat {state.take}.</p>
      ) : (
        state?.needs && <p>This page is for {state.needs === 'admin' ? 'admins' : 'students'}. Log in with that account.</p>
      )}
      <div className="passes">
        {ROLES.map(([key, label, stock, text]) => (
          <button
            key={key}
            type="button"
            className={`pass stock-${stock}${torn === key ? ' torn-off' : ''}`}
            onClick={() => enterAs(key)}
            aria-label={`Log in as ${label.toLowerCase()}`}
          >
            <span className="pass-body">
              <span className="pass-role">{label}</span>
              <span>
                <strong>{DEMO_LOGINS[key].name}</strong>
                <br />
                {text}
              </span>
            </span>
            <span className="pass-stub">
              <span>Log in</span>
            </span>
          </button>
        ))}
      </div>
      <form className="login-form" noValidate onSubmit={submit}>
        <p>
          Or type a demo login: {DEMO_LOGINS.student.email} with {DEMO_LOGINS.student.password}, {DEMO_LOGINS.admin.email} with{' '}
          {DEMO_LOGINS.admin.password}.
        </p>
        <label>
          Email
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="button">Log in</button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
