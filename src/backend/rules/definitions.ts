import types from './types.json' with { type: 'json' };
import type { IconName } from '#calls/shapes/icons.ts';
import type { Named } from './lists.ts';

type Ids = readonly string[];
type Tone = 'plain' | 'blue' | 'green' | 'red';
export type Filter = Readonly<Record<string, string | number | readonly unknown[]>>;

/** A type of record. */
interface RecordType extends Named {
  readonly article: 'a' | 'an';
  /** What several are called, as in the middle of a sentence. */
  readonly many: string;
  readonly icon: IconName;
  /** What stands before its name in a row. */
  readonly picture: 'face' | 'cover';
  readonly view?: 'list';
  readonly document?: true;
  readonly comments?: true;
  /** The field that lists the records it tells about. */
  readonly about?: 'mentions';
  readonly types?: readonly (Named & { readonly shape: 'circle' | 'square' })[];
}

/** A way a record can sit under another. */
interface Parent {
  readonly id: string;
  readonly parent: string;
  /** What can sit there, and the field of its file that names the parent. With `each`, everything in that list of it names one. */
  readonly children: readonly {
    readonly type: string;
    readonly as: string;
    readonly each?: string;
  }[];
}

/** Where a step can stand. */
interface Workflow extends Named {
  readonly tone: Tone;
  readonly weak?: true;
  /** The status of an asset whose steps come to this. */
  readonly asset?: string;
}

/** A property that nobody writes. */
interface Calculated extends Named {
  readonly kind: 'choice' | 'share' | 'number';
  readonly names?: true;
  readonly all?: string;
  readonly none?: string;
  readonly how:
    | 'type'
    | 'parents'
    | 'status-category'
    | 'unresolved'
    | 'open'
    | 'done'
    | 'busy'
    | 'asked'
    | 'who'
    | 'info';
  /**
   * The types of records that have it, each with where it looks. An event that looks at its `record` has what that says now.
   * Without it, every type has it.
   */
  readonly for?: Readonly<Record<string, string>>;
  /** The property it stands right before, where a record has that too. */
  readonly before?: string;
  /** The value it has while an environment variable is set. */
  readonly signs?: Readonly<Record<string, string>>;
  readonly note?: string;
  readonly groups?: readonly (Named & { readonly choices: Ids })[];
  readonly choices?: readonly (Named & { readonly tone?: Tone; readonly hollow?: true })[];
}

/** A section of Details for the records that belong to one. */
export interface SectionOfRecords extends Named {
  readonly data: string;
  /** It gathers the records that have this one as any of these properties. */
  readonly by?: Ids;
  /** It gathers the records this one lists in that field. */
  readonly from?: 'mentions';
  readonly filter?: Filter;
  readonly group?: string;
  readonly nest?: Ids;
  readonly views: Ids;
  readonly sort: string;
  readonly log?: true;
}

interface Definitions {
  readonly types: readonly RecordType[];
  readonly parents: readonly Parent[];
  /** From least to most. Several steps together have the first of these that any of them has. */
  readonly workflow: readonly Workflow[];
  /** In the order they are worked out. */
  readonly calculated: readonly Calculated[];
  readonly sections: readonly SectionOfRecords[];
}

/** What types.json says every record can be, and what is worked out for it. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- TypeScript reads each word in a JSON file as any text
export const definitions = types as Definitions;
