import { createBrowserRouter, Navigate, Outlet, RouterProvider, ScrollRestoration, useLocation } from 'react-router-dom';
import { Footer, Header } from './components.jsx';
import Certificate from './pages/Certificate.jsx';
import Door from './pages/Door.jsx';
import EventPage from './pages/EventPage.jsx';
import Events from './pages/Events.jsx';
import GuestList from './pages/GuestList.jsx';
import Login from './pages/Login.jsx';
import Manage from './pages/Manage.jsx';
import NotFound from './pages/NotFound.jsx';
import Tickets from './pages/Tickets.jsx';
import { useStore } from './store.js';

function Site() {
  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
      {/* The first page of a visit has no key of its own. Without this, it would start at the place of another page. */}
      <ScrollRestoration getKey={({ key, pathname }) => (key === 'default' ? pathname : key)} />
    </>
  );
}

function Only({ role }) {
  const { role: current } = useStore();
  const { pathname, search } = useLocation();
  return current === role ? <Outlet /> : <Navigate to="/login" replace state={{ from: pathname + search, needs: role }} />;
}

const router = createBrowserRouter([
  {
    element: <Site />,
    children: [
      { index: true, element: <Events /> },
      { path: 'events/:id', element: <EventPage /> },
      { path: 'login', element: <Login /> },
      {
        element: <Only role="student" />,
        children: [
          { path: 'tickets/:code?', element: <Tickets /> },
          { path: 'tickets/:code/door', element: <Door /> },
          { path: 'certificates/:code', element: <Certificate /> },
        ],
      },
      {
        element: <Only role="admin" />,
        children: [
          { path: 'manage', element: <Manage /> },
          { path: 'manage/:id', element: <GuestList /> },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
