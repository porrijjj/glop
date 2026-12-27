import type { WebFrameMain } from 'electron';
import { servingOn } from '#backend/calls/at-home.ts';

/** Whether an address is one of the glopper that is running. None is while nobody can read where that is. */
export function isOurs(home: string, address: string): boolean {
  try {
    return URL.parse(address)?.origin === `http://127.0.0.1:${servingOn(home).port}`;
  } catch {
    return false;
  }
}

/** Whether it is the page of glopper itself, and nothing that is shown in it. */
export const isPage = (home: string, frame: WebFrameMain | null): boolean =>
  frame !== null && frame.parent === null && isOurs(home, frame.origin);
