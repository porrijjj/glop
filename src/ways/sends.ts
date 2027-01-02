import { sendDrawn } from './drawn.ts';
import { sendInstalled, sendListed } from './files.ts';
import { sendPreview } from './previews.ts';
import { sendRun } from './run-page.ts';
import { sendUnsent } from './unsent.ts';
import { sendWebsitePicture } from './websites/send.ts';

/** What is no part of the page itself, by the first name in its address. */
export const SENDS = new Map([
  ['files', sendListed],
  ['extensions', sendInstalled],
  ['previews', sendPreview],
  ['drawn', sendDrawn],
  ['unsent', sendUnsent],
  ['run', sendRun],
  ['websites', sendWebsitePicture],
]);
