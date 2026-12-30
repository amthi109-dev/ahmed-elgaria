import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker so the entire 3D game is cached for offline play
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // App shell and procedural game engine are cached for offline play
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
