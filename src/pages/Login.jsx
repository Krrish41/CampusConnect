import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { DEMO_LOGINS } from '../sample-data.js';
import { logIn, useStore } from '../store.js';
import { useTitle } from '../useTitle.js';

const START = { student: '/', admin: '/manage' };
const ROLES = [['student', 'Student', 'butter'], ['admin', 'Admin', 'sky']];

export default function Login() {
  const { role } = useStore();
  const { state } = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  useTitle('Log in');

  if (role && (!state?.needs || state.needs === role)) return <Navigate to={state?.from ?? START[role]} replace />;

  const submit = (event) => {
    event.preventDefault();
    if (!logIn(email, password)) setError('Email or password is wrong.');
  };
  const fill = (key) => {
    setEmail(DEMO_LOGINS[key].email);
    setPassword(DEMO_LOGINS[key].password);
    setError('');
  };

  return (
    <div className="page">
      <h1 className="title">Log in</h1>
      {state?.needs && <p>This page is for {state.needs === 'admin' ? 'admins' : 'students'}. Log in with that account.</p>}
      <div className="login">
        <form className="card" onSubmit={submit}>
          <label>
            Email
            <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="button">Log in</button>
        </form>
        <section>
          <h2>Demo accounts</h2>
          {ROLES.map(([key, label, stock]) => (
            <div key={key} className={`demo-account stock-${stock}`}>
              <p>
                <strong>{label}</strong>
                <br />
                <code>{DEMO_LOGINS[key].email}</code>
                <br />
                <code>{DEMO_LOGINS[key].password}</code>
              </p>
              <button type="button" className="button quiet" onClick={() => fill(key)}>
                Fill in {label.toLowerCase()}
              </button>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
