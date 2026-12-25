/** The small pictures of files, at `/previews/PROJECT/MARK.webp`. */
import { open } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Here } from '#backend/calls/here.ts';
import { keepPreview, previewAt } from '#backend/calls/previews.ts';
import { mark as fingerprint } from '#calls/shapes/ids.ts';
import { FOREVER, send } from './send.ts';

/** Ten times what one mostly has. */
const MOST = 1_000_000;

function named(here: Here, { pathname }: URL) {
  const [project = '', name = '', ...more] = pathname.split('/').slice(2).map(decodeURIComponent);
  const mark = name.replace(/\.webp$/u, '');
  const isRight = more.length === 0 && mark !== name && fingerprint.safeParse(mark).success;
  return isRight && here.ids.includes(project) ? { project, mark } : undefined;
}

/** Gives whether there was one. */
export async function sendPreview(
  here: Here,
  url: URL,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<boolean> {
  const wanted = named(here, url);
  const place = wanted && (await previewAt(here, wanted.project, wanted.mark));
  const file = place === undefined ? null : await open(place).catch(() => null);
  if (!file) return false;
  try {
    await send(file, '.webp', request, response, FOREVER);
    return true;
  } finally {
    await file.close();
  }
}

/** None when it is too large. */
async function bodyOf(request: IncomingMessage): Promise<Buffer | undefined> {
  const pieces: Buffer[] = [];
  let size = 0;
  for await (const piece of request) {
    if (!Buffer.isBuffer(piece)) return undefined;
    size += piece.length;
    if (size > MOST) return undefined;
    pieces.push(piece);
  }
  return Buffer.concat(pieces);
}

/** Keeps one that the page drew. Gives whether it did. */
export async function takePreview(here: Here, url: URL, request: IncomingMessage): Promise<boolean> {
  const wanted = named(here, url);
  const content = wanted && (await bodyOf(request));
  return wanted !== undefined && content !== undefined && keepPreview(here, wanted.project, wanted.mark, content);
}
