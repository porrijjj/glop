/**
 * What the project says of each property it adds, in `properties.json`, and an extension of each that it brings, in the
 * `properties` of its `extension.json`. An extension can also bring kinds of properties, which draw a value their own way.
 */
import { z } from 'zod';
import { definitions, slotsOf } from '#backend/rules/definitions.ts';
import { type Drawing, inFolder, isInOneFolder, notInOneFolder } from './drawn.ts';
import type { Choice, Whose } from '#backend/rules/shapes.ts';
import { eitherOf, toUse } from '#backend/rules/lists.ts';
import { extensionOf, isWhole, wholeId } from '#backend/rules/whole-ids.ts';
import { ALL_WORK, isWork, workTypes } from '#backend/rules/work.ts';
import type { Entry } from './entries.ts';
import { pillIcon } from './icon.ts';
import { anyWord, text, whole, word } from './pieces.ts';

/** What a value of a file can be. */
const PLAIN = ['text', 'number', 'share', 'date'] as const;
/** What a value of a record can be. */
const KINDS = [...PLAIN, 'date-time', 'choice', 'link', 'user', 'record'] as const;
/** Which of them this is. None for one that an extension brings. */
export const kindOfGlopper = (kind: string) => KINDS.find((one) => one === kind);

const isKind = (kind: string) => kindOfGlopper(kind) !== undefined || whole.safeParse(kind).success;
const NO_KIND = `use ${KINDS.join(', ')}, or EXTENSION/ID if it comes from an extension`;

/** Which kind of its type a record is. A validation says with one of its own which types it applies to. */
const FINER = definitions.types.flatMap(({ slots, document }) => (document ? [] : (slots?.subtype ?? [])));
/** The subtypes of records that can have something, such as some asset types. Without it all can. */
export const filter = z
  .strictObject(Object.fromEntries(FINER.map((id) => [id, z.union([whole, z.array(whole).min(1)]).exactOptional()])))
  .exactOptional();
const choice = z.strictObject({
  id: word,
  name: text,
  /** When to choose it. */
  about: text.exactOptional(),
  filter,
});
export const choices = z.array(choice).min(1);
/** In place of a list: others give it all of its choices. */
const ADDED = 'added';
const OWN_TYPES = [ALL_WORK, ...workTypes, 'user', 'event'];
const type = z.union([z.enum(OWN_TYPES), whole], {
  error: ({ input }) =>
    input === undefined ? undefined : `use ${eitherOf([...OWN_TYPES, 'EXTENSION/ID if it comes from an extension'])}`,
});
const EXAMPLE = 'such as { "task": "saved" }';
const said = {
  id: word,
  name: text,
  /** What it is for. */
  about: text.exactOptional(),
  /** The types of records that can have it, each with where its value comes from. */
  types: z
    .record(z.string(), z.json(), {
      error: ({ code }) =>
        code === 'invalid_type'
          ? `use an object mapping each type to where its value comes from, ${EXAMPLE}`
          : undefined,
    })
    .refine((types) => Object.keys(types).length > 0, {
      error: `include at least one type, ${EXAMPLE}`,
      when: ({ issues }) => issues.length === 0,
    }),
  /** Those of them that can have several values. */
  several: z.array(type).min(1).exactOptional(),
  /** One of Glopper, or one that an extension brings, such as `flags/stripes`. */
  kind: z.string().refine(isKind, NO_KIND),
  icon: pillIcon.exactOptional(),
  choices: z.union([choices, z.string().pipe(z.literal(ADDED))]).exactOptional(),
  /** Whether its choices are plain text and no pills. */
  plain: z.literal(true).exactOptional(),
  /** The types of records that it can name. */
  of: z.array(type).min(1).exactOptional(),
  /** Whether records nest under the one that they name here. */
  nests: z.literal(true).exactOptional(),
  /** Whether it can also have the name of somebody who isn't on the team. */
  others: z.literal(true).exactOptional(),
  /** Whether nobody can add a record without a value for it. One that is there already can be without. */
  required: z.literal(true).exactOptional(),
  /** Whether each change of a value is saved as something that happened, and Activity shows it. */
  activity: z.literal(true).exactOptional(),
  /** Whether it is about a single record, so that a fork begins without the value of its origin. */
  clear_on_fork: z.literal(true).exactOptional(),
  filter,
  /** Whether only an open record shows it, and no card and no table. */
  details_only: z.literal(true).exactOptional(),
  /** The other one it stands right after or before, such as `priority` or `flags/stripes`. */
  after: anyWord.exactOptional(),
  before: anyWord.exactOptional(),
};
const shape = z.strictObject(said);
type Said = z.output<typeof shape>;

/** What only goes with one kind, and whether that needs it. */
const ONLY = [
  // One that only takes values from others has the choices of those
  { field: 'choices', kind: 'choice', isNeeded: ({ types }: Said) => Object.values(types).includes('saved') },
  { field: 'of', kind: 'record', isNeeded: () => true },
  { field: 'nests', kind: 'record', isNeeded: () => false },
  { field: 'others', kind: 'user', isNeeded: () => false },
  { field: 'icon', kind: 'choice', isNeeded: () => false },
  { field: 'plain', kind: 'choice', isNeeded: () => false },
] as const;

const lacks = (kind: string) => `required when kind is ${kind}`;

/** Why nobody can tell what its values have to be, although its file can be read. The problems of that file say it too. */
export function whyUnusable(one: Said): string | undefined {
  if (!isKind(one.kind)) return `kind: ${NO_KIND}`;
  const lacking = ONLY.find(
    ({ field, kind, isNeeded }) => isNeeded(one) && kind === one.kind && one[field] === undefined,
  );
  return lacking && `${lacking.field}: ${lacks(one.kind)}`;
}

const isSaved = ({ types }: Said) => Object.values(types).includes('saved');
/** Nothing happens to a user, so nobody could see there what they had. */
const canBeInActivity = (one: Said) => isSaved(one) && one.types['user'] !== 'saved';

function check({ value, issues }: z.core.ParsePayload<Said>): void {
  const refuse = (field: string, message: string) =>
    issues.push({ code: 'custom', input: value, path: [field], message });
  for (const { field, kind, isNeeded } of ONLY) {
    const isThere = value[field] !== undefined;
    if (isThere && value.kind !== kind) refuse(field, `only allowed when kind is ${kind}; remove it or change kind`);
    if (!isThere && value.kind === kind && isNeeded(value)) refuse(field, lacks(kind));
  }
  const isIn = (one: string) =>
    Object.hasOwn(value.types, one) || (isWork(one) && Object.hasOwn(value.types, ALL_WORK));
  const strange = value.several?.find((one) => !isIn(one));
  if (value.required && !isSaved(value))
    refuse('required', 'only saved values can be required; remove it or use "saved" in types');
  if (value.activity && !canBeInActivity(value))
    refuse(
      'activity',
      'only saved values on epics, tasks, assets, and other work can be logged in Activity; remove it or change types',
    );
  const without = Object.keys(value.types).find(
    (one) => !Object.hasOwn(value.filter ?? {}, slotsOf(one).subtype ?? ''),
  );
  if (value.filter && without !== undefined)
    refuse(
      'filter',
      `${Object.keys(value.filter).join(', ')} does not exist for ${without}; remove filter or ${without}`,
    );
  if (strange !== undefined) refuse('several', `${strange} is not in types; add it to types or remove it from several`);
}

export const property = shape.check(check).refine((one) => one.after === undefined || one.before === undefined, {
  path: ['before'],
  error: 'use after or before, not both',
});

export const propertyKind = z
  .strictObject({
    id: word,
    /** The kind of Glopper that its values are saved, sorted and filtered as. */
    as: z.enum(['text', 'number', 'date']),
    /** The JavaScript that draws a value. */
    page: inFolder,
    style: inFolder.exactOptional(),
  })
  .refine(isInOneFolder, notInOneFolder);

/** What only the subtypes that all of these filters leave can have, as the rules take it. Without a filter it is for all. */
export function forSubtypes(...all: readonly Pick<Said, 'filter'>[]): Pick<Choice, 'subtypes'> {
  const [first, ...others] = all
    .map(({ filter: one = {} }) => Object.values(one).flatMap((some) => some ?? []))
    .filter((some) => some.length > 0);
  return first ? { subtypes: first.filter((one) => others.every((some) => some.includes(one))) } : {};
}

/** Those that it says itself. */
const listedChoices = <Of>(all: readonly Of[] | typeof ADDED | undefined): readonly Of[] =>
  all === undefined || all === ADDED ? [] : all;
/** Whether others add choices to it. */
export const isGrowing = ({ choices: all }: Pick<OwnProperty, 'choices'>): boolean => all === ADDED;

type Naming = Pick<Said, 'filter'> & { readonly choices?: readonly Pick<Said, 'filter'>[] | typeof ADDED };
/** The types that a property and its choices are for, as far as they name any. */
export const subtypesIn = (one: Naming): string[] => [
  ...new Set(
    [one, ...listedChoices(one.choices)].flatMap(({ filter: own = {} }) =>
      Object.values(own).flatMap((some) => some ?? []),
    ),
  ),
];

/** The types of extensions that have it or that it names. */
export const wholeTypesIn = ({ types = {}, several = [], of = [] }: Partial<Said>): string[] => [
  ...new Set([...Object.keys(types), ...several, ...of].filter(isWhole)),
];

/** Gives all of an extension, or none while nobody can tell. */
export type TypesOf = (extension: string) => readonly Whose[] | undefined;
type Named = Partial<Said> & Naming & { readonly name: string };

/** What is wrong with the types that this names, one sentence each. Another one can be right. */
export function unknownIn(one: Named, typesOf: TypesOf): string[] {
  const unknown = (what: string, named: string, known: readonly string[] | undefined) =>
    known && !known.includes(named) ? [`Property ${one.name}: unknown ${what} ${named}${toUse(known)}`] : [];
  return [
    ...wholeTypesIn(one).flatMap((named) => {
      const own = typesOf(extensionOf(named))?.filter(({ subtype }) => subtype === undefined);
      const known = own?.map(({ type: its }) => its);
      return unknown('type', named, known);
    }),
    ...subtypesIn(one).flatMap((named) =>
      unknown(
        'asset type',
        named,
        typesOf(extensionOf(named))?.flatMap(({ subtype }) => subtype ?? []),
      ),
    ),
  ];
}

/** All that something says about its choices, with an extension in front of their IDs when it adds them to the property of somebody else. */
export function choicesIn({ choices: its, ...together }: Pick<Said, 'choices' | 'filter'>, extension = ''): Choice[] {
  const choiceOf = ({ id, name, about, ...own }: z.output<typeof choice>): Choice => ({
    id: extension === '' ? id : wholeId(extension, id),
    name,
    ...(about !== undefined && { about }),
    ...forSubtypes(together, own),
  });
  return listedChoices(its).map(choiceOf);
}

export type OwnProperty = z.output<typeof property>;
export interface BroughtProperty extends Omit<OwnProperty, 'id'>, Entry {}
export interface PropertyKind extends Omit<z.output<typeof propertyKind>, 'id' | 'page' | 'style'>, Entry, Drawing {}

const plainChoices = z.array(z.strictObject({ id: word, name: text })).min(1);
/** What an extension says of each property of its files. */
export const fileProperty = z.discriminatedUnion('kind', [
  z.strictObject({ id: word, name: text, kind: z.enum(PLAIN) }),
  z.strictObject({
    id: word,
    name: text,
    kind: z.literal('choice'),
    icon: pillIcon.exactOptional(),
    choices: plainChoices,
  }),
]);
