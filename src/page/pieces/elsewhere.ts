/** Which files can only be seen on their own website. */
import { useSyncExternalStore } from 'react';
import type { Cover } from '#calls/shapes/files.ts';

type Linked = Pick<Cover, 'link' | 'url'>;

/** An address can end like a picture and still open a page about it, which looks the same as a picture that is gone. */
const pages = new Set<string>();
const changes = new EventTarget();

const listen = (changed: () => void) => {
  changes.addEventListener('change', changed);
  return () => changes.removeEventListener('change', changed);
};
const count = () => pages.size;

/** Whether this file is one, which can change once it was tried. */
export function useElsewhere(): (file: Linked) => boolean {
  useSyncExternalStore(listen, count);
  return ({ link, url }) => link !== undefined && (url === undefined || pages.has(url));
}

/** This one didn't load although it could be reached, so it counts as a page from now on. */
export function didNotLoad({ link, url }: { [Key in keyof Linked]: Linked[Key] | undefined }): void {
  if (link === undefined || url === undefined) return;
  pages.add(url);
  changes.dispatchEvent(new Event('change'));
}
