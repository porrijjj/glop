import types from './types.json' with { type: 'json' };
import type { IconName } from '#calls/shapes/icons.ts';
import type { Named } from './lists.ts';

type Ids = readonly string[];
type Tone = 'plain' | 'blue' | 'green' | 'red';
/** Choices by the property they are of. */
type Choices = Readonly<Record<string, string | number | readonly unknown[]>>;
/** What records have to have, and in `not` what none of them may have. */
export interface Filter {
  readonly [property: string]: Choices[string] | Choices;
  readonly not?: Choices;
}

/** Which property fills which slot, wherever a record is shown. */
export interface Slots {
  /** Which kind of its type it is, such as the asset type of a record. */
  readonly subtype?: string;
  /** Where it stands: on a card, in a row and beside Activity. */
  readonly status?: string;
  /** What the status is about, right after it. */
  readonly beside?: string;
  /** Who works on it, before all other facts. */
  readonly who?: string;
  /** How far it is, along a card. */
  readonly strip?: string;
  /** How many there are of what the middle of a card names. */
  readonly middle?: string;
  /** Everything else on a card, in order. What somebody adds comes after these. */
  readonly facts?: Ids;
  /** When it last changed, at the end. */
  readonly end?: string;
}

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
  /** It goes through stages, and its steps say where it stands. Somebody moves any other work by hand. */
  readonly stages?: true;
  /** It is something that happened, which no record can name. */
  readonly happened?: true;
  readonly slots?: Slots;
  readonly types?: readonly (Named & { readonly shape: 'circle' | 'square' })[];
}

/** A way a record can sit under another. */
interface Parent {
  readonly id: string;
  readonly parent: string;
  /** What can sit there, and names the parent in the property with that ID. With `each`, everything in that list of it names one. */
  readonly children: readonly {
    readonly type: string;
    readonly each?: string;
  }[];
}

/** Where a step can stand. */
interface Workflow extends Named {
  readonly tone: Tone;
  readonly weak?: true;
  /** The status of a record whose steps come to this. */
  readonly asset?: string;
}

/**
 * What a value is calculated from: the records that name this one in a property, those that this one names in one, or what it
 * holds itself. A filter leaves only some.
 */
export type Look = ({ readonly by: string } | { readonly through: string } | { readonly in: 'steps' | 'comments' }) & {
  readonly filter?: Filter;
};
/** What an event says about how somebody made it. */
export interface Info {
  /** What it is while an environment variable is set. */
  readonly signs?: Readonly<Record<string, string>>;
  readonly note?: string;
}

/** Where the value of a property comes from: a file says it among the values of its record, or it is calculated. */
export type ValueFrom =
  | 'saved'
  /** A file says it in a field of its own, which only Glopper's own have. */
  | 'field'
  /** The record that has it. */
  | 'itself'
  | { readonly count: Look }
  /** How much of them is `done`, from 0 to 1. */
  | { readonly share: Look & { readonly done: Filter } }
  /** What they say for a property. An event goes `through` its `record`. */
  | { readonly values: Look & { readonly property: string } }
  /** In a way that no data can say, which only Glopper's own have. */
  | 'code'
  | { readonly info: Info };

type OwnChoice = Named & { readonly tone?: Tone; readonly hollow?: true };

/** A property that every project has. Those that a project or an extension adds say the same things in the same words. */
export interface OwnProperty extends Named {
  readonly kind: 'text' | 'number' | 'share' | 'date-time' | 'choice' | 'link' | 'user' | 'record' | 'reaction';
  /** The types of records that have it, each with where its value comes from. */
  readonly types: Readonly<Record<string, ValueFrom>>;
  /** Those of them that can have several values. */
  readonly several?: Ids;
  /** `any` is whatever records say, and `added` are those that the project and its extensions have for it. */
  readonly choices?: readonly OwnChoice[] | 'any' | 'added' | 'types' | 'user-types';
  /** What one word of a filter means. */
  readonly groups?: readonly (Named & { readonly choices: Ids })[];
  /** Its choices are plain text and no pills. */
  readonly plain?: true;
  /** The types of records that it can name. */
  readonly of?: Ids;
  /** It can also have the name of somebody who isn't on the team. */
  readonly others?: true;
  /** Nobody can add a record without a value for it. */
  readonly required?: true;
  /** Each change of a value is saved as something that happened, and Activity shows it. */
  readonly activity?: true;
  /** What Activity says before the new value, and which event that is there, when it isn't what it says of any other. */
  readonly change?: { readonly event: 'assigned'; readonly says: string };
  readonly none?: string;
  readonly icon?: IconName;
  /** The property it stands right before, where a record has that too. */
  readonly before?: string;
}

/** A section of Details, or a tab beside it, for the records that belong to one. */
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
  /** In the order they stand in. */
  readonly properties: readonly OwnProperty[];
  readonly sections: readonly SectionOfRecords[];
  /** Beside Details, for what needs more room than a section has. */
  readonly tabs: readonly SectionOfRecords[];
}

/** What types.json says every record can be, and what is worked out for it. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- TypeScript reads each word in a JSON file as any text
export const definitions = types as Definitions;

export function ownProperty(id: string): OwnProperty {
  const found = definitions.properties.find((one) => one.id === id);
  if (!found) throw new Error(`types.json has no property ${id}`);
  return found;
}

/** Which property fills each slot of a record of this type. Nobody asks for one of these by its ID. */
export const slotsOf = (type: string | undefined): Slots =>
  definitions.types.find(({ id }) => id === type)?.slots ?? {};

/** The properties that say where a record itself stands. One that takes a status from others only tells about those. */
export const standings: ReadonlySet<string> = new Set(definitions.types.flatMap(({ slots }) => slots?.status ?? []));
const [usual] = standings;
/** That of a record. One whose file can't be read doesn't say its type, and has that of work. */
export const standingOf = (type: string | undefined): string =>
  (type === undefined ? usual : slotsOf(type).status) ?? '';

/** The properties that say which kind of its type a record is. */
export const subtypes: ReadonlySet<string> = new Set(definitions.types.flatMap(({ slots }) => slots?.subtype ?? []));

/** All that a card shows of a record. */
export const onCard = ({ status, who, beside, facts = [], strip, end }: Slots): string[] =>
  [status, who, beside, ...facts, strip, end].filter((id) => id !== undefined);
