/** How a command talks to the Glopper that answers the page already, or finds out that there is none. */
import { request } from 'node:http';
import type { IncomingMessage, OutgoingHttpHeaders } from 'node:http';
import { text } from 'node:stream/consumers';
import { z } from 'zod';
import type { Serving } from '#backend/calls/at-home.ts';
import { isSame, proofOf } from './proof.ts';

/**
 * `/open` gives an address that lets one browser in to the project in `folder`, there `at` a place in the page. Without a
 * folder, `at` is what the address of the page was when somebody left. `/find` gives the full path of the file that the page
 * gets `at` an address. `/startable` does so too, with the folder of its project, and only for one that somebody can start: with
 * this `program`, or as one itself.
 * `/known` says which version has all that changed in the project in `folder` until now,
 * when it is open there. That can take as long as a look at everything. `/choose` gives an ID with which the page can open that
 * folder, or without one the folder of the project that was open last, and `/leave` says that the app was closed,
 * and `/end` makes room for a newer Glopper. `/wait` is only answered when somebody has asked for that, and breaks off when
 * Glopper ends in any other way.
 */
export const asked = z.strictObject({
  folder: z.string().optional(),
  at: z.string().optional(),
  program: z.string().optional(),
});
const answered = z.object({
  /** Which Glopper it is. */
  version: z.string(),
  address: z.string().optional(),
  id: z.string().optional(),
  /** None when it isn't there. */
  file: z.string().optional(),
  folder: z.string().optional(),
  known: z.object({ version: z.string(), changes: z.number() }).optional(),
  /** Why it didn't do it. */
  refused: z.string().optional(),
});
export type Asked = z.infer<typeof asked>;
export type Answered = z.infer<typeof answered>;

/** Where it gives something new, and the header with which that comes back. With it, nobody can say again what they heard. */
export const ONCE = 'once';
export const PROOF = 'proof';

/** It answers at once, unless it reads something large right now. */
const PATIENCE = 15_000;

interface Sent {
  readonly patience: number;
  /** Says when nobody waits for the answer any more. */
  readonly leaving?: AbortSignal | undefined;
  readonly content?: string;
  readonly headers?: OutgoingHttpHeaders;
}

async function send(port: number, what: string, { patience, leaving, content = '', headers = {} }: Sent) {
  const ends = [leaving ?? [], patience === Infinity ? [] : AbortSignal.timeout(patience)].flat();
  const { promise, resolve, reject } = Promise.withResolvers<IncomingMessage>();
  request(`http://127.0.0.1:${port}/${what}`, {
    method: 'POST',
    agent: false, // never through a proxy
    headers,
    signal: AbortSignal.any(ends),
  })
    .on('response', resolve)
    .on('error', reject)
    .end(content);
  const response = await promise;
  return { said: await text(response), proof: String(response.headers[PROOF]) };
}

/**
 * `patience` is for all of it, and `leaving` ends it before. None when nobody is there, or another program. That one learns
 * nothing it could use, and nobody believes it.
 */
export async function tell(
  { port, secret }: Serving,
  what: 'open' | 'find' | 'startable' | 'known' | 'choose' | 'wait' | 'leave' | 'end',
  asks: Asked = {},
  patience = PATIENCE,
  leaving?: AbortSignal,
): Promise<Answered | undefined> {
  try {
    const end = performance.now() + patience;
    const { said: once } = await send(port, ONCE, { patience: Math.min(patience, PATIENCE), leaving });
    const content = JSON.stringify(asks);
    const { said, proof } = await send(port, what, {
      patience: Math.max(0, Math.ceil(end - performance.now())),
      leaving,
      content,
      headers: { [ONCE]: once, [PROOF]: proofOf(secret, what, once, content) },
    });
    return isSame(proof, proofOf(secret, 'answer', once, said)) ? answered.parse(JSON.parse(said)) : undefined;
  } catch {
    return undefined;
  }
}
