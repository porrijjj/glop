import { servingOn } from '#backend/calls/at-home.ts';

/** Whether an address is one of the glop that is running. */
export const isOurs = (home: string, address: string): boolean =>
  URL.parse(address)?.origin === `http://127.0.0.1:${servingOn(home).port}`;
