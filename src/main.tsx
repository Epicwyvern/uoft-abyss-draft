import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ConfirmHost } from './components/Modal';
import { ABYSS_SPIRE_BG_URL } from './assets';
import { installSfx } from './audio/sfx';
import './styles.css';
import './net/net.css';

// The background image (styles.css, body::before) is hotlinked; its URL lives with the other assets.
document.documentElement.style.setProperty('--abyss-bg', `url("${ABYSS_SPIRE_BG_URL}")`);
installSfx();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <ConfirmHost />
  </StrictMode>,
);
