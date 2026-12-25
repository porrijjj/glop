/** What extensions draw files with on the page, at `/types/EXTENSION/MARK/PATH`. */
import { open } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { Here } from '#backend/calls/here.ts';
import { inType } from '#backend/calls/served.ts';
import { path as inside } from '#calls/shapes/ids.ts';
import { namesIn } from './names.ts';
import { mayDo } from './page.ts';
import { mediaTypeFor, send } from './send.ts';

/**
 * Only what lies in the folder that a type has for it. The mark is only there so that an open page loads what changed. The
 * files beside that one don't have it in their names, so a browser asks for all of them each time. Gives whether there was one.
 */
export async function sendDrawn(
  here: Here,
  url: URL,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<boolean> {
  const [extension = '', , ...names] = namesIn(url);
  const { data: place } = inside.safeParse(names.join('/'));
  const folder = place === undefined ? undefined : inType(here, extension, place);
  const file = place === undefined || folder === undefined ? null : await open(join(folder, place)).catch(() => null);
  if (!file || place === undefined) return false;
  try {
    const { size, mtimeMs } = await file.stat();
    const headers = { ...mayDo(place), 'cache-control': 'private, no-cache', etag: `"${size}-${mtimeMs}"` };
    if (request.headers['if-none-match'] === headers.etag) response.writeHead(304, headers).end();
    else await send(file, mediaTypeFor(place), request, response, headers);
    return true;
  } finally {
    await file.close();
  }
}
