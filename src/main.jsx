import '@fontsource-variable/anybody/wdth.css';
import '@fontsource-variable/atkinson-hyperlegible-next';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

// Whoever goes on before a page change has faded, or turns the phone during it, skips the rest of it. That is no error.
addEventListener('unhandledrejection', (event) => {
  if (['AbortError', 'InvalidStateError'].includes(event.reason?.name) && /transition/i.test(event.reason.message)) event.preventDefault();
});

createRoot(document.getElementById('root')).render(<App />);