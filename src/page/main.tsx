import { showLastTheme } from './data/theme.ts';
import { stayWithDrops } from './no-leaving.ts';
import { stayInOne } from './one-window.ts';
import { openPage } from './open.tsx';

/** How large one pixel of the screen is here, which follows its scale and the zoom of the browser. */
const setPixel = () => document.documentElement.style.setProperty('--pixel', `${1 / devicePixelRatio}px`);
setPixel();
addEventListener('resize', setPixel);
if (window.glopper) stayInOne();
stayWithDrops();
showLastTheme();

const page = document.querySelector('#page');
if (page) openPage(page, `ws://${location.host}/calls`);
