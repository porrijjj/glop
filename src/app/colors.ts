/** Colors of the page for what the window draws itself, light or dark like the page. */
import { nativeTheme } from 'electron';
import css from '#page/styles/names.css?raw';
import { colorIn, OF_SMALL_WINDOW } from '#scripts/named-colors.ts';

const named = (name: string) => {
  const [light, dark] = colorIn(css, name);
  return () => (nativeTheme.shouldUseDarkColors ? dark : light);
};

export const PAGE = named('page');
export const SOFT = named('soft');
const ofSmallWindow = OF_SMALL_WINDOW.map(named);
export const smallWindowColors = (): string[] => ofSmallWindow.map((color) => color());
