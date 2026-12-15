import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/jersey-25/latin-400.css';
import '@fontsource/jersey-10/latin-400.css';
import '@fontsource/jacquard-24/latin-400.css';
import './ui/styles/base.css';
import './ui/styles/game.css';
import './ui/styles/title.css';
import './ui/styles/menu.css';
import './ui/styles/heroes.css';
import './ui/styles/gear.css';
import './ui/styles/summon.css';
import './ui/styles/quests.css';
import './ui/styles/merchant.css';
import './ui/styles/skilltree.css';
import './ui/styles/raids.css';
import './ui/styles/intro.css';
import './ui/styles/tutorial.css';
import { useHud } from './game/hud';
import { useGame } from './game/store';
import { setLanguage } from './game/text';
import { App } from './ui/App';
import { live, useUi } from './ui/uiStore';

// Development only: lets the screenshot tools drive the game from the console.
if (import.meta.env.DEV) Object.assign(window, { __pr: { game: useGame, ui: useUi, hud: useHud, live } });

// The text follows the player's language from the first frame on.
setLanguage(useGame.getState().settings.language);
useGame.subscribe((s, prev) => {
  if (s.settings.language !== prev.settings.language) setLanguage(s.settings.language);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
