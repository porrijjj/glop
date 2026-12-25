import { sendDrawn } from './drawn.ts';
import { sendInstalled, sendListed } from './files.ts';
import { sendPreview } from './previews.ts';

/** What is no part of the page itself, by the first name in its address. */
export const SENDS = new Map([
  ['files', sendListed],
  ['extensions', sendInstalled],
  ['previews', sendPreview],
  ['drawn', sendDrawn],
]);
