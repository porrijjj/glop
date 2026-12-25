/** How a command talks to the glop that answers the page already, or finds out that there is none. */
import { request } from 'node:http';
import type { IncomingMessage } from 'node:http';
import { text } from 'node:stream/consumers';
import { z } from 'zod';
import type { Serving } from '#backend/calls/at-home.ts';

/** `/open` gives an address that lets one browser in to the project in `folder`, and `/end` makes room for a newer glop. */
export const asked = z.strictObject({ folder: z.string().optional() });
const answered = z.object({
  /** Which glop it is. */
  version: z.string(),
  address: z.string().optional(),
  /** Why it didn't do it. */
  refused: z.string().optional(),
});
export type Asked = z.infer<typeof asked>;
export type Answered = z.infer<typeof answered>;

/** It answers at once, unless it reads something large right now. */
const PATIENCE = 15_000;

/** None when nobody is there, or another program. */
export async function tell(
  { port, secret }: Serving,
  what: 'open' | 'end',
  asks: Asked = {},
): Promise<Answered | undefined> {
  const { promise, resolve, reject } = Promise.withResolvers<IncomingMessage>();
  try {
    request(`http://127.0.0.1:${port}/${what}`, {
      method: 'POST',
      agent: false, // never through a proxy
      headers: { authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(PATIENCE),
    })
      .on('response', resolve)
      .on('error', reject)
      .end(JSON.stringify(asks));
    return answered.parse(JSON.parse(await text(await promise)));
  } catch {
    return undefined;
  }
}
