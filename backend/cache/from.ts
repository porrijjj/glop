import { entriesFor, placed } from '#backend/files/entries.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { FileType } from '#backend/files/file-type.ts';
import type { Mark } from '#backend/files/look.ts';
import type { View } from '#backend/files/view.ts';
import type { Contents } from './contents.ts';
import type { Media } from './media.ts';
import type { Setup } from './setup.ts';
import type { Texts } from './texts.ts';

/** What there is on this computer. A project only has what it uses. */
export interface Installed {
  readonly extensions: readonly InstalledExtension[];
  readonly types: readonly FileType[];
  readonly views: readonly View[];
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
export interface From {
  readonly texts: Texts;
  readonly media: Media;
  /** The types of files that the project has. */
  readonly types: readonly FileType[];
  readonly setup: Setup;
}

/** The views that a tab of a project can have, in the order it offers them. It `uses` these extensions. */
export const viewsFor = ({ views }: Pick<Installed, 'views'>, uses: ReadonlySet<string>): readonly View[] =>
  placed(entriesFor(views, uses));

/** The types of files of a project. */
export const typesFor = ({ types }: Installed, { uses }: Setup): readonly FileType[] => entriesFor(types, uses);
