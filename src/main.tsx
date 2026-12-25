import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', {scope: '/'})
      .then((registration) => {
        setInterval(() => {
          void registration.update();
        }, 60 * 1000 * 15);
      })
      .catch(() => {
        // Ignore registration error inside restricted iframe previews
      });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
