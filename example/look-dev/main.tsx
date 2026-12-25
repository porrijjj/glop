import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LookDev } from './look-dev.tsx';

const setPixel = () => document.documentElement.style.setProperty('--pixel', `${1 / devicePixelRatio}px`);
setPixel();
addEventListener('resize', setPixel);

const page = document.querySelector('#page');
if (page) {
  createRoot(page).render(
    <StrictMode>
      <LookDev />
    </StrictMode>,
  );
}
