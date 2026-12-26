/** For tests: lets the page of a test in at a glop that runs, as a browser is. */
import type { Here } from '#backend/calls/here.ts';
import { fresh } from '#ways/proof.ts';
import { cookieFrom } from '#ways/sample.ts';
import { serve } from '#ways/server.ts';

/** The browser that a test runs in, which has no other way to go to another address. */
declare const happyDOM: { readonly setURL: (address: string) => void };

/** The same for every start, so the page is still let in after glop was gone. */
const secret = fresh();
/** The test has the page already. */
const page = { send: (_: unknown, response: { end: () => void }) => response.end() };

/** At this port, or at any that is free. */
export async function served(here: Here, port = 0) {
  const glop = await serve(here, { page, port, secret });
  happyDOM.setURL(`http://127.0.0.1:${glop.port}/${location.hash}`);
  document.cookie = await cookieFrom(glop.open());
  return { port: glop.port, calls: `ws://127.0.0.1:${glop.port}/calls`, end: glop.end };
}
