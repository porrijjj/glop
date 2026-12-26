/** Colors of the page for what the window draws itself, light or dark like the system. */
import { nativeTheme } from 'electron';
import css from '#page/style.css?raw';

const named = (name: string) => {
  const [, light = '', dark = ''] = new RegExp(`--color-${name}: light-dark\\((.+?), (.+?)\\)`, 'u').exec(css) ?? [];
  return () => (nativeTheme.shouldUseDarkColors ? dark : light);
};

export const PAGE = named('page');
export const INK = named('ink');
