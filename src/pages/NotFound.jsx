import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Hall from '../hall/Hall.jsx';
import { useWideScreen } from '../hall/useWideScreen.js';
import { stockOf } from '../ticket-art.js';
import { wantsStillness } from '../useShine.js';
import { useTitle } from '../useTitle.js';

const HALL = { id: '2', capacity: 96 };
const SCREEN = { lines: ['Nobody', 'here'], footer: ['No date, no time', 'No such place'] };
const NO_TICKETS = [];
const LOOK = 2600; // milliseconds
const STEP = 37; // has no divisor in common with the seats, so the light gets to every chair

// An empty hall. The light goes from chair to chair and looks for a guest.
export default function NotFound() {
  const [lit, setLit] = useState(50);
  const isWide = useWideScreen();
  const shift = useMemo(() => (isWide ? [0.3, 0] : [0, 0]), [isWide]);
  useTitle('Page not found');
  useEffect(() => {
    if (wantsStillness()) return;
    const timer = setInterval(() => setLit((seat) => ((seat - 1 + STEP) % HALL.capacity) + 1), LOOK);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className={`hall-page stock-${stockOf(HALL)}`}>
      <Hall event={HALL} tickets={NO_TICKETS} own={lit} shift={shift} screen={SCREEN} onPick={setLit} label={(seat) => `Nobody in seat ${seat}`} />
      <div className="hall-text">
        <h1 className="title">This page doesn’t exist</h1>
        <p className="lead">This hall is empty, because no event takes place here.</p>
        <p>The address may be mistyped, or the event was deleted.</p>
        <div className="actions">
          <Link className="button" to="/#programme" viewTransition>
            See all events
          </Link>
        </div>
      </div>
    </section>
  );
}
