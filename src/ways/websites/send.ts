/** The pictures that websites have for links, at `/websites/PROJECT/MARK`. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { buffer } from 'node:stream/consumers';
import type { Here } from '#backend/calls/here.ts';
import { websitePictureAt } from '#backend/calls/websites.ts';
import { openAt } from '#backend/storage/disk/opened.ts';
import { mark as fingerprint } from '#calls/shapes/ids.ts';
import { namesIn } from '#ways/names.ts';
import { FOREVER, send } from '#ways/send.ts';
import { HEAD, pictureType } from './picture.ts';

/** Whatever is in one, it can't act as the page. */
const HEADERS = { ...FOREVER, 'content-security-policy': 'sandbox' };

/** Gives whether there was one. */
export async function sendWebsitePicture(
  here: Here,
  url: URL,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<boolean> {
  const [project = '', mark, ...more] = namesIn(url);
  const isRight = more.length === 0 && fingerprint.safeParse(mark).success && here.ids.includes(project);
  const file = isRight ? await openAt(await websitePictureAt(here, project, String(mark))).catch(() => null) : null;
  if (!file) return false;
  try {
    const head = await buffer(file.part(0, HEAD - 1));
    await send(file, pictureType(head), request, response, HEADERS);
    return true;
  } finally {
    await file.close();
  }
}
