import { useEffect } from 'react';
import { HashRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { DemoBar, Footer, Header } from './components.jsx';
import Certificate from './pages/Certificate.jsx';
import Events from './pages/Events.jsx';
import GuestList from './pages/GuestList.jsx';
import Login from './pages/Login.jsx';
import Manage from './pages/Manage.jsx';
import NotFound from './pages/NotFound.jsx';
import Tickets from './pages/Tickets.jsx';
import { useStore } from './store.js';

function Site() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <DemoBar />
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

function Only({ role }) {
  const { role: current } = useStore();
  const { pathname } = useLocation();
  return current === role ? <Outlet /> : <Navigate to="/login" replace state={{ from: pathname, needs: role }} />;
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Site />}>
          <Route index element={<Events />} />
          <Route path="login" element={<Login />} />
          <Route element={<Only role="student" />}>
            <Route path="tickets" element={<Tickets />} />
            <Route path="certificates/:code" element={<Certificate />} />
          </Route>
          <Route element={<Only role="admin" />}>
            <Route path="manage" element={<Manage />} />
            <Route path="manage/:id" element={<GuestList />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
