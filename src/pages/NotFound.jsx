import { Link } from 'react-router-dom';
import { useTitle } from '../useTitle.js';

export default function NotFound() {
  useTitle('Page not found');
  return (
    <div className="page">
      <h1 className="title">This page doesn’t exist</h1>
      <p>
        The address may be mistyped, or the event was deleted. <Link to="/">See all events</Link>
      </p>
    </div>
  );
}
