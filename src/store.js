// Keeps the data and the login of this visitor in localStorage.
import { useSyncExternalStore } from 'react';
import { dateOf } from './rules.js';
import { DEMO_LOGINS, createSampleData } from './sample-data.js';

const DATA_KEY = 'campusconnect-data';
const LOGIN_KEY = 'campusconnect-login';

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(DATA_KEY));
    const isComplete = Array.isArray(data?.events) && Array.isArray(data.tickets) && data.students && data.tickets.every((t) => t.seat);
    // Sample data that nobody has changed moves along with the calendar.
    if (isComplete && (data.changed || data.seededOn === dateOf(new Date()))) return data;
  } catch {
    // Blocked or damaged storage: start with the sample data.
  }
  return createSampleData(new Date());
}

function loadLogin() {
  try {
    return DEMO_LOGINS[localStorage.getItem(LOGIN_KEY)] ? localStorage.getItem(LOGIN_KEY) : null;
  } catch {
    return null;
  }
}

function save(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Without storage the page works until it is closed.
  }
}

let state = { data: load(), role: loadLogin() };
const listeners = new Set();
const set = (changes) => {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
};

// Another tab changed the data or logged out.
window.addEventListener('storage', () => set({ data: load(), role: loadLogin() }));

export function change(rule, ...args) {
  const data = { ...rule(state.data, ...args, new Date()), changed: true };
  save(DATA_KEY, JSON.stringify(data));
  set({ data });
}

export function resetData() {
  save(DATA_KEY, null);
  set({ data: createSampleData(new Date()) });
}

// Returns the role, or null if the email or the password is wrong.
export function logIn(email, password) {
  const role = Object.keys(DEMO_LOGINS).find(
    (key) => DEMO_LOGINS[key].email === email.trim().toLowerCase() && DEMO_LOGINS[key].password === password
  );
  if (!role) return null;
  save(LOGIN_KEY, role);
  set({ role });
  return role;
}

export function logOut() {
  save(LOGIN_KEY, null);
  set({ role: null });
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useStore = () => useSyncExternalStore(subscribe, () => state);
