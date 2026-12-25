/** The files of projects, which the page shows. */
import { open } from 'node:fs/promises';
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { Here } from '#backend/calls/here.ts';
import { served } from '#backend/calls/served.ts';
import { path as inside } from '#calls/shapes/ids.ts';
import { send } from './send.ts';

const YEAR = 31_536_000;

/** One that somebody asks for by its fingerprint never becomes another, so a browser keeps it. It asks for any other each time. */
const kept = (wanted: string | null, mark: string | undefined): OutgoingHttpHeaders => ({
  'cache-control': wanted === null ? 'private, no-cache' : `private, max-age=${YEAR}, immutable`,
  ...(mark !== undefined && { etag: `"${mark}"` }),
  // Whatever a file of a project has in it, it can't act as the page
  'content-security-policy': 'sandbox',
});

/**
 * Sends the file at `/files/PROJECT/PATH?v=MARK`. Only one that a record lists is there. With `v`, one that has changed since
 * isn't either, so nothing newer passes for what somebody saw. Gives whether there was one.
 */
export async function sendFile(
  here: Here,
  { pathname, searchParams }: URL,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<boolean> {
  const [project = '', ...names] = pathname.split('/').slice(2).map(decodeURIComponent);
  const place = names.join('/');
  if (!inside.safeParse(place).success || place.includes('://') || !here.ids.includes(project)) return false;
  const file = await open(join(here.folder(project), place)).catch(() => null);
  if (!file) return false;
  try {
    const { size, mtimeMs } = await file.stat();
    const known = await served(here, project, place, ({ bytes, changed }) => bytes === size && changed === mtimeMs);
    const wanted = searchParams.get('v');
    if (!known || (wanted !== null && wanted !== known.mark)) return false;
    const headers = kept(wanted, known.mark);
    if (known.mark !== undefined && request.headers['if-none-match'] === headers['etag'])
      response.writeHead(304, headers).end();
    else await send(file, place, request, response, headers);
    return true;
  } finally {
    await file.close();
  }
}
