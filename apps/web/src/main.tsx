import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { installThemeSync } from './theme/cssVars';
import './index.css';

// Set theme vars synchronously before first paint to avoid a color flash.
installThemeSync();

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element #root not found');

createRoot(rootEl).render(
  <StrictMode>
    {/* The site is served from a sub-path on GitHub Pages. BASE_URL is Vite's own. */}
    {/* eslint-disable-next-line turbo/no-undeclared-env-vars */}
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
