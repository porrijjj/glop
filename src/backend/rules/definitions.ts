import types from './types.json' with { type: 'json' };
import type { IconName } from '#calls/shapes/icons.ts';
import type { Named } from './lists.ts';
import { isWhole } from './whole-ids.ts';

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
  /** Which kind of its type it is, after the extension that brings it. */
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

/** What a type of record can do. */
interface Can {
  /** What stands before its name in a row. */
  readonly picture: 'face' | 'cover';
  readonly view?: 'list';
  readonly document?: true;
  readonly comments?: true;
  /**
   * It goes through stages, and its steps say where it stands. Somebody moves any other work by hand. Of what extensions
   * bring, each record says whether it does.
   */
  readonly stages?: true;
  /** It is something that happened, which no record can name. */
  readonly happened?: true;
  readonly slots?: Slots;
}

/** A type of record. */
interface RecordType extends Named, Can {
  /** What several are called, as in the middle of a sentence. */
  readonly many: string;
  readonly icon: IconName;
  readonly types?: readonly (Named & { readonly shape: 'circle' | 'square' })[];
}

/** Where a step can stand. */
interface HowFar extends Named {
  readonly tone: Tone;
  readonly weak?: true;
  /** The status of a record whose steps come to this. */
  readonly status?: string;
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
  /**
   * How much of them is `done`, from 0 to 1. With a `property`, which is a share too, each of the others counts as what it has
   * for that.
   */
  | { readonly share: Look & { readonly done: Filter; readonly property?: string } }
  /** What they say for a property. An event goes `through` its `record`. */
  | {
      readonly values: Look & { readonly property: string };
      /** A record without any steps says it itself. Only Glopper's own have this. */
      readonly without?: 'saved';
    }
  /** In a way that no data can say, which only Glopper's own have. */
  | 'code'
  | { readonly info: Info };

/** How a type gets a value from all that nests under it. */
type WithNested =
  | { readonly count: { readonly filter: Filter } }
  | { readonly share: { readonly filter: Filter; readonly done: Filter; readonly property: string } };

type OwnChoice = Named & { readonly tone?: Tone; readonly hollow?: true };

/** A property that every project has. Those that a project or an extension adds say the same things in the same words. */
export interface OwnProperty extends Named {
  readonly kind: 'text' | 'number' | 'share' | 'date-time' | 'choice' | 'link' | 'user' | 'record' | 'reaction';
  /** What it is for, when its name doesn't say enough. */
  readonly about?: string;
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
  /** Only an open record shows it, and no card and no table. */
  readonly details_only?: true;
  /** The types of records that it can name. */
  readonly of?: Ids;
  /** Records nest under the one that they name here, which is of one type. */
  readonly nests?: true;
  /** Where the value comes from for each type that work nests under, by the property that does that. */
  readonly with_nested?: WithNested;
  /** It can also have the name of somebody who isn't on the team. */
  readonly others?: true;
  /** Nobody can add a record without a value for it. */
  readonly required?: true;
  /** Each change of a value is saved as something that happened, and Activity shows it. */
  readonly activity?: true;
  /** One of two records says it, and it holds for both of them. */
  readonly both_ways?: true;
  /** It is about a single record, so a fork begins without the value of its origin. */
  readonly clear_on_fork?: true;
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
  readonly from?: string;
  readonly filter?: Filter;
  readonly group?: string;
  readonly nest?: Ids;
  readonly views: Ids;
  readonly sort: string;
  readonly log?: true;
}

interface Definitions {
  readonly types: readonly RecordType[];
  /** The same for every type that an extension brings. Wherever something is said for a type, `brought` stands for all of them. */
  readonly brought: Can;
  /** From least to most. Several steps together have the first of these that any of them has. */
  readonly workflow_progress: readonly HowFar[];
  /** In the order they stand in. */
  readonly properties: readonly OwnProperty[];
  readonly sections: readonly SectionOfRecords[];
  /** Beside Details, for what needs more room than a section has. */
  readonly tabs: readonly SectionOfRecords[];
}

type Nesting = Pick<OwnProperty, 'id' | 'nests' | 'of'> & { readonly kind: string };
/** The type of the records that others nest under when they name them in this property. */
export const nestsUnder = ({ nests, kind, of = [] }: Omit<Nesting, 'id'>): string | undefined =>
  nests === true ? (kind === 'user' ? 'user' : of[0]) : undefined;
/** Whether that is work, and no user. */
export const nestsWork = (one: Omit<Nesting, 'id'>): boolean => one.nests === true && one.kind === 'record';

/** Where the values of a property come from, also for the types that work nests under because of any of `all`. */
export function typesWith(
  { types: own, with_nested: nested }: Pick<OwnProperty, 'types' | 'with_nested'>,
  all: readonly Nesting[],
): OwnProperty['types'] {
  if (!nested) return own;
  const from = (by: string): ValueFrom =>
    'count' in nested ? { count: { by, ...nested.count } } : { share: { by, ...nested.share } };
  return { ...own, ...Object.fromEntries(all.filter(nestsWork).map((one) => [nestsUnder(one) ?? '', from(one.id)])) };
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- TypeScript reads each word in a JSON file as any text
const said = types as Definitions;
/** What types.json says every record can be, and what is worked out for it. */
export const definitions: Definitions = {
  ...said,
  properties: said.properties.map((one) => Object.assign({}, one, { types: typesWith(one, said.properties) })),
};

/** How types.json calls every type that an extension brings, such as `stories/story`. It calls any other by its ID. */
export const BROUGHT = 'brought';
export const calledHere = (type: string): string => (isWhole(type) ? BROUGHT : type);

/** What something says for a type, whether it names that type itself or all that extensions bring. */
export const saysFor = <Of>(all: Readonly<Record<string, Of>>, type: string): Of | undefined =>
  all[type] ?? all[calledHere(type)];
/** Whether a type is among these. */
export const hasType = (all: Ids, type: string): boolean => all.includes(type) || all.includes(calledHere(type));

/** The properties that hold for both of two records when one of them says it. */
export const BOTH_WAYS: Ids = definitions.properties.filter((one) => one.both_ways === true).map(({ id }) => id);

const abilities = new Map<string, Can>([
  ...definitions.types.map((one) => [one.id, one] as const),
  [BROUGHT, definitions.brought],
]);
export const canDo = (type: string): Can | undefined => abilities.get(calledHere(type));

export function ownProperty(id: string): OwnProperty {
  const found = definitions.properties.find((one) => one.id === id);
  if (!found) throw new Error(`types.json has no property ${id}`);
  return found;
}

/** Which property fills each slot of a record of this type. Nobody asks for one of these by its ID. */
export const slotsOf = (type: string | undefined): Slots => (type === undefined ? undefined : canDo(type)?.slots) ?? {};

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
