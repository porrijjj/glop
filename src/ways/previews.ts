/** The small pictures of files, at `/previews/PROJECT/DRAWN.webp`. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Here } from '#backend/calls/here.ts';
import { keepPreview, previewAt } from '#backend/calls/previews.ts';
import { openAt } from '#backend/storage/disk/opened.ts';
import { drawn } from '#calls/shapes/ids.ts';
import { bodyOf } from './body.ts';
import { namesIn } from './names.ts';
import { FOREVER, send } from './send.ts';

/** Ten times what one mostly has. */
const MOST = 1_000_000;

function named(here: Here, url: URL) {
  const [project = '', name = '', ...more] = namesIn(url);
  const own = name.replace(/\.webp$/u, '');
  const isRight = more.length === 0 && own !== name && drawn.safeParse(own).success;
  return isRight && here.ids.includes(project) ? { project, own } : undefined;
}

/** Gives whether there was one. */
export async function sendPreview(
  here: Here,
  url: URL,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<boolean> {
  const wanted = named(here, url);
  const place = wanted && (await previewAt(here, wanted.project, wanted.own));
  const file = place === undefined ? null : await openAt(place).catch(() => null);
  if (!file) return false;
  try {
    await send(file, 'image/webp', request, response, FOREVER);
    return true;
  } finally {
    await file.close();
  }
}

/** Keeps one that the page drew. Gives whether it did. */
export async function takePreview(here: Here, url: URL, request: IncomingMessage): Promise<boolean> {
  const wanted = named(here, url);
  const content = wanted && (await bodyOf(request, MOST));
  return wanted !== undefined && content !== undefined && keepPreview(here, wanted.project, wanted.own, content);
}
