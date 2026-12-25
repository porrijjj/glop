import type { InstalledExtension } from '#backend/files/extension.ts';
import type { FileType } from '#backend/files/file-type.ts';
import type { Mark } from '#backend/files/look.ts';
import type { Contents } from './contents.ts';
import type { Media } from './media.ts';
import type { Setup } from './setup.ts';
import type { Texts } from './texts.ts';

/** What there is on this computer for every project. */
export interface Installed {
  readonly extensions: readonly InstalledExtension[];
  readonly types: readonly FileType[];
}
/** Somebody can install something while a project is open. */
export type Finds = () => Installed;

/** What somebody saw of the files while this program did something else. */
export interface Seen {
  readonly files: ReadonlyMap<string, Mark>;
  /** The real size and date of every event, from somebody who wants to know whether one changed. */
  readonly events?: ReadonlyMap<string, Mark>;
  /** The version there was before. */
  readonly since: string;
  /** The large files somebody has read by now. */
  readonly contents?: Contents;
}

/** What everything in the cache is made from. */
export interface From extends Pick<Installed, 'types'> {
  readonly texts: Texts;
  readonly media: Media;
  readonly setup: Setup;
}
