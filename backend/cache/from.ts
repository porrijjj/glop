import type { Media } from './media.ts';
import type { Setup } from './setup.ts';
import type { Texts } from './texts.ts';

/** What everything in the cache is made from. */
export interface From {
  readonly texts: Texts;
  readonly media: Media;
  readonly setup: Setup;
}
