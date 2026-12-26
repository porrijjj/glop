/** Gets files from websites. Only what somebody asked for is ever fetched. */
import { Refused } from '#backend/calls/refusal.ts';

/** Longer than a slow connection needs for the largest file. */
const PATIENCE = 30 * 60_000;

/** What a website answers for something that isn't there, or that only some may see. */
const HIDDEN = new Set([401, 403, 404]);

/** The whole file, or a refusal once it is larger than `most`. */
async function read(answer: Response, address: string, most: number): Promise<Buffer> {
  const all: Uint8Array[] = [];
  let size = 0;
  const pieces: AsyncIterable<Uint8Array> | null = answer.body;
  for await (const piece of pieces ?? []) {
    size += piece.length;
    if (size > most) throw new Refused(`${address} exceeds the ${most / 1_000_000} MB size limit`);
    all.push(piece);
  }
  return Buffer.concat(all);
}

/** `most` is in bytes. */
export async function get(address: string, most: number): Promise<Buffer> {
  try {
    const answer = await fetch(address, { signal: AbortSignal.timeout(PATIENCE) });
    if (!answer.url.startsWith('https:')) throw new Refused(`${address} redirects to a non-HTTPS URL`);
    if (HIDDEN.has(answer.status)) throw new Refused(`${address} was not found or requires authentication`);
    if (!answer.ok) throw new Refused(`Could not download ${address} (HTTP ${answer.status})`);
    return await read(answer, address, most);
  } catch (error) {
    if (error instanceof Refused) throw error;
    throw new Refused(`Could not reach ${address}. Verify your internet connection and try again`);
  }
}
