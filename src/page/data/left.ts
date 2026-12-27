/** The app opens where it was closed. What is gone since then is left out of that address, instead of saying so. */
import { readPlace, toAddress, type Place } from './address.ts';

/** None in a browser, where somebody can have followed a link. */
let left = window.glopper && location.hash;

/** Where the app was opened, for as long as nobody went anywhere since. */
export const asLeft = (): string | undefined => (location.hash === left ? left : undefined);

export function goOn(from: string, change: (place: Place) => Place): void {
  if (location.hash !== from) return;
  location.replace(toAddress(change(readPlace(from))));
  left = location.hash;
}
