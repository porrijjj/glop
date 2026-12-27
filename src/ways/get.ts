/** Gets files from websites. Only what somebody asked for is ever fetched. */
import { Refused } from '#backend/calls/refusal.ts';

/** Longer than a slow connection needs for the largest file. */
const PATIENCE = 30 * 60_000;

/** What is on GitHub stays there. It hands on its files to these, and never to anybody else. */
const GITHUB = /^https:\/\/github\.com\//u;
const ON_GITHUB = /^https:\/\/(?:(?:[\w-]+\.)?github\.com|[\w-]+\.githubusercontent\.com)\//u;

/** What a website answers for something that isn't there, or that only some may see. */
const HIDDEN = new Set([401, 403, 404]);

/** What people call the website of an address. */
const websiteOf = (address: string) => (GITHUB.test(address) ? 'GitHub' : new URL(address).host);

/** The whole file, or a refusal once it is larger than `most`. */
async function read(answer: Response, address: string, most: number): Promise<Buffer> {
  const all: Uint8Array[] = [];
  let size = 0;
  const pieces: AsyncIterable<Uint8Array> | null = answer.body;
  for await (const piece of pieces ?? []) {
    size += piece.length;
    if (size > most)
      throw new Refused(`${address} exceeds the ${most / 1_000_000} MB size limit`, undefined, { isFinal: true });
    all.push(piece);
  }
  return Buffer.concat(all);
}

/** `most` is in bytes, and `patience` in ms. */
export async function get(address: string, most: number, patience = PATIENCE): Promise<Buffer> {
  try {
    const answer = await fetch(address, { signal: AbortSignal.timeout(patience) });
    if (!answer.url.startsWith('https:')) throw new Refused(`${address} redirects to a non-HTTPS URL`);
    if (GITHUB.test(address) && !ON_GITHUB.test(answer.url)) throw new Refused(`${address} redirects away from GitHub`);
    if (HIDDEN.has(answer.status)) throw new Refused(`Couldn’t find ${address}. It may be private or no longer exist.`);
    if (answer.status >= 500)
      throw new Refused(`${websiteOf(address)} is temporarily unavailable. Try again in a moment.`);
    if (!answer.ok) throw new Refused(`Could not download ${address} (HTTP ${answer.status})`);
    return await read(answer, address, most);
  } catch (error) {
    if (error instanceof Refused) throw error;
    throw new Refused(
      `Couldn’t reach ${websiteOf(address)}. Make sure you’re connected to the internet and try again.`,
    );
  }
}
