import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/jersey-10/latin-400.css';
import '@fontsource/jacquard-24/latin-400.css';
import './ui/styles/base.css';
import './ui/styles/game.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
