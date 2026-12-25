/** The address says what is open: `?project=ID#/PAGE/TAB?step=…&over=LINK&over=LINK`. */
import { useSyncExternalStore } from 'react';

export interface Place {
  page?: string | undefined;
  tab?: string | undefined;
  /** What is open over the page, from the bottom up. */
  over?: readonly string[];
}

export function readPlace(hash: string): Place {
  const [path = '', asked] = hash.replace(/^#\/?/u, '').split('?');
  try {
    const [page, tab] = path.split('/').map(decodeURIComponent);
    return { page, tab, over: new URLSearchParams(asked).getAll('over') };
  } catch {
    return {}; // a damaged address is none
  }
}

export function toAddress({ page = '', tab = '', over = [] }: Place) {
  const asked = new URLSearchParams(over.map((link) => ['over', link]));
  return `#/${encodeURIComponent(page)}/${encodeURIComponent(tab)}${asked.size > 0 ? `?${asked}` : ''}`;
}

export const readProject = () => new URLSearchParams(location.search).get('project');

const listen = (changed: () => void) => {
  addEventListener('hashchange', changed);
  return () => removeEventListener('hashchange', changed);
};

export const usePlace = () => readPlace(useSyncExternalStore(listen, () => location.hash));
