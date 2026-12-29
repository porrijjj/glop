/** Colors of the page for what the window draws itself, light or dark like the page. */
import { nativeTheme } from 'electron';
import css from '#page/style.css?raw';

const named = (name: string) => {
  const [, light = '', dark = ''] = new RegExp(`--color-${name}: light-dark\\((.+?), (.+?)\\)`, 'u').exec(css) ?? [];
  return () => (nativeTheme.shouldUseDarkColors ? dark : light);
};

export const PAGE = named('page');
export const SOFT = named('soft');
export const RAISED = named('raised');
export const LINE = named('line');
export const INK = named('ink');
