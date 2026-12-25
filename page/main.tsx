import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { connect, ConnectionContext } from './data/connection.ts';
import { App } from './pages/app.tsx';

/** How large one pixel of the screen is here, which follows its scale and the zoom of the browser. */
const setPixel = () => document.documentElement.style.setProperty('--pixel', `${1 / devicePixelRatio}px`);
setPixel();
addEventListener('resize', setPixel);

const connection = connect(`ws://${location.host}/calls`);

const page = document.querySelector('#page');
if (page) {
  createRoot(page).render(
    <StrictMode>
      <QueryClientProvider client={connection.queries}>
        <ConnectionContext value={connection}>
          <App />
        </ConnectionContext>
      </QueryClientProvider>
    </StrictMode>,
  );
}
