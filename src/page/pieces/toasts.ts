/**
 * What the page says for a while about all of itself, over whatever is open. Anything can say something and take it back,
 * and `Toasts` draws it. The same one is never there twice. What is so for a while goes by itself, and what has happened stays
 * until somebody closes it.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { FADE } from './fade.ts';

export interface ToastWords {
  title: string;
  /** What it happened to, with a line of its own that leads there. */
  about?: { readonly name: string; readonly href: string; readonly onClick: () => void } | undefined;
  says?: string | undefined;
  /** Only for something that has happened. It has a button to close it then, and this is told once somebody did. */
  onClose?: (() => void) | undefined;
}
interface Said extends ToastWords {
  readonly id: string;
  readonly isLeaving: boolean;
}

/** The newest last. */
let toasts: readonly Said[] = [];
/** Wherever they can be drawn: the page, and a popup over it, which would cover them and keep them from being read aloud. */
let places: readonly string[] = [];
const changes = new EventTarget();
const tell = () => changes.dispatchEvent(new Event('change'));
const listen = (changed: () => void) => {
  changes.addEventListener('change', changed);
  return () => changes.removeEventListener('change', changed);
};

/** One that is there says this from now on, and keeps its place. */
export function showToast(id: string, toast: ToastWords): void {
  const next: Said = { ...toast, id, isLeaving: false };
  toasts = toasts.some((one) => one.id === id) ? toasts.map((one) => (one.id === id ? next : one)) : [...toasts, next];
  tell();
}

/** It is gone once it has faded, unless it is shown again meanwhile. */
export function hideToast(id: string): void {
  const last = toasts.find((one) => one.id === id && !one.isLeaving);
  if (!last) return;
  const leaving = { ...last, isLeaving: true };
  toasts = toasts.map((one) => (one === last ? leaving : one));
  tell();
  setTimeout(() => {
    toasts = toasts.filter((one) => one !== leaving);
    tell();
  }, FADE);
}

export const useToasts = () => useSyncExternalStore(listen, () => toasts);

/** Only the last place there is draws them. */
export function takePlace(place: string): () => void {
  places = [...places, place];
  tell();
  return () => {
    places = places.filter((one) => one !== place);
    tell();
  };
}
export const useIsLast = (place: string) => useSyncExternalStore(listen, () => places.at(-1) === place);

/** What is over sooner is no news: Glopper is back after 1.8 s when it was only updated. */
const LASTING = 2000;

/** Says it for as long as it is so. */
export function useToastWhile(id: string, toast: ToastWords | null) {
  const isSo = toast !== null;
  const { title = '', says } = toast ?? {};
  const [isLasting, setLasting] = useState(false);
  useEffect(() => {
    const timer = isSo ? setTimeout(() => setLasting(true), LASTING) : undefined;
    return () => {
      clearTimeout(timer);
      setLasting(false);
      hideToast(id);
    };
  }, [id, isSo]);
  useEffect(() => {
    if (isSo && isLasting) showToast(id, { title, says });
  }, [id, isSo, isLasting, title, says]);
}
