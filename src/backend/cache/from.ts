import { entriesFor } from '#backend/files/entries.ts';
import type { FileType } from '#backend/files/file-type.ts';
import type { Brought } from '#backend/files/for-page.ts';
import type { KnownOutside } from '#backend/files/outside-known.ts';
import type { LinkType } from '#backend/files/link-type.ts';
import type { Reads } from './made/standing.ts';
import type { Media } from './media.ts';
import type { Setup } from './setup.ts';
import type { Texts } from './texts.ts';
import type { AllInstalled } from './wanted.ts';

/** What there is on this computer. A project only has what it uses. */
export interface Installed extends Brought, AllInstalled {
  /** The folders outside of every project here, where that has files. */
  readonly outside: readonly KnownOutside[];
}
/** Somebody can install something while a project is open. */
export type Finds = () => Installed;

/** What everything in the cache is made from. */
export interface From {
  readonly texts: Texts;
  readonly media: Media;
  /** The types of files that the project has. */
  readonly types: readonly FileType[];
  readonly setup: Setup;
  readonly others: Reads['others'];
}

/** The types of files of a project. */
export const typesFor = ({ types }: Installed, { uses }: Setup): readonly FileType[] => entriesFor(types, uses);
/** And its types of links. */
export const linkTypesFor = ({ linkTypes }: Installed, { uses }: Setup): readonly LinkType[] =>
  entriesFor(linkTypes, uses);
