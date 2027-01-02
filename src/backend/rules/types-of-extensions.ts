/** What an extension says of the types it brings. */
import type { IconName } from '#calls/shapes/icons.ts';
import type { Named } from './lists.ts';
import type { Approval } from './team.ts';

type Ids = readonly string[];

interface Described extends Named {
  readonly about: string;
}
/** What an extension says of a type it brings that goes through stages. */
interface Staged extends Described {
  /** In the order a record goes through them. */
  readonly stages: Ids;
  readonly optional?: Ids;
  readonly approval: Approval;
}
/** Where the files of a record are. Without it, they are beside what it says. */
interface WithFiles {
  /** In a folder of the project, which it gets when somebody adds it. */
  readonly files?: 'project';
}
/** A type whose records each are of a finer one. */
export interface Above extends WithFiles {
  /** With its extension in front. */
  readonly id: string;
  /** What several are called, as in the middle of a sentence. */
  readonly many: string;
  /** What says which finer one a record is of. */
  readonly property: Named;
}
/** A type that is no finer one. */
interface OfItsOwn extends WithFiles, Pick<Above, 'many'> {
  readonly of?: undefined;
  readonly icon: IconName;
  /** The tab that each of its records that has it opens on, with its extension in front. */
  readonly opens?: string;
}
/** A finer one of a type that is there, which says everything else. */
interface Finer {
  readonly of: Above;
  readonly many?: undefined;
  readonly files?: undefined;
  readonly opens?: undefined;
}
export type TypeWithStages = Staged & { readonly subtype?: undefined } & (Finer | OfItsOwn);
interface WithoutStages extends Described, OfItsOwn {
  readonly stages?: undefined;
  readonly optional?: undefined;
  /** The property that says which finer type a record is of. Those have the stages. Without it, somebody moves each by hand. */
  readonly subtype?: Named;
}
export type TypeOfExtension = TypeWithStages | WithoutStages;
