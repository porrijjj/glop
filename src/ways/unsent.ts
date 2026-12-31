/** The files that somebody adds to what they write, at `/unsent/PROJECT/ID/NAME`. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Here } from '#backend/calls/here.ts';
import { addedAt, keepAdded } from '#backend/calls/unsent.ts';
import { openAt } from '#backend/storage/disk/opened.ts';
import { draftId } from '#calls/shapes/ids.ts';
import { namesIn } from './names.ts';
import { FOREVER, send } from './send.ts';

function named(here: Here, url: URL) {
  const [project = '', id = '', name = '', ...more] = namesIn(url);
  const isRight = more.length === 0 && name !== '' && draftId.safeParse(id).success && here.ids.includes(project);
  return isRight ? { project, id, name } : undefined;
}

/** Keeps one that the page brings, and says of which type it is. */
export async function takeUnsent(here: Here, url: URL, request: IncomingMessage): Promise<object | false> {
  const wanted = named(here, url);
  return (wanted && (await keepAdded(here, wanted, request))) ?? false;
}

/** Sends one back, so the page can show it. Gives whether it was there. */
export async function sendUnsent(
  here: Here,
  url: URL,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<boolean> {
  const wanted = named(here, url);
  const found = wanted && (await addedAt(here, wanted));
  const file = found && (await openAt(found.place).catch(() => null));
  if (!file) return false;
  try {
    // Whatever it has in it, it can't act as the page
    await send(file, found.mediaType, request, response, { ...FOREVER, 'content-security-policy': 'sandbox' });
    return true;
  } finally {
    await file.close();
  }
}
