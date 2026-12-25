import type { FileType } from '#backend/files/file-type.ts';
import type { Area } from '#backend/rules/shapes.ts';
import type { Media } from './media.ts';
import type { Setup } from './setup.ts';
import type { Texts } from './texts.ts';

/** What there is on this computer for every project. */
export interface Installed {
  readonly areas: readonly Area[];
  readonly types: readonly FileType[];
}

/** What everything in the cache is made from. */
export interface From extends Pick<Installed, 'types'> {
  readonly texts: Texts;
  readonly media: Media;
  readonly setup: Setup;
}
