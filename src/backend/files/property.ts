/**
 * What the project says of each property it adds, in `properties.json`, and an extension of each that it brings, in the
 * `properties` of its `extension.json`. An extension can also bring kinds of properties, which draw a value their own way.
 */
import { z } from 'zod';
import { type Drawing, inFolder, isInOneFolder, notInOneFolder } from './drawn.ts';
import { workTypes } from '#backend/rules/work.ts';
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

const choices = z.array(z.strictObject({ id: word, name: text })).min(1);
const type = z.enum([...workTypes, 'user', 'event']);
const EXAMPLE = 'such as { "task": "saved" }';
const said = {
  id: word,
  name: text,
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
  choices: choices.exactOptional(),
  /** Whether its choices are plain text and no pills. */
  plain: z.literal(true).exactOptional(),
  /** The types of records that it can name. */
  of: z.array(type).min(1).exactOptional(),
  /** Whether it can also have the name of somebody who isn't on the team. */
  others: z.literal(true).exactOptional(),
  /** Whether nobody can add a record without a value for it. One that is there already can be without. */
  required: z.literal(true).exactOptional(),
  /** Whether each change of a value is saved as something that happened, and Activity shows it. */
  activity: z.literal(true).exactOptional(),
};
const own = z.strictObject(said);
const brought = z.strictObject({ ...said, after: anyWord.exactOptional(), before: anyWord.exactOptional() });
type Said = z.output<typeof own>;

/** What only goes with one kind, and whether that needs it. */
const ONLY = [
  // One that only takes values from others has the choices of those
  { field: 'choices', kind: 'choice', isNeeded: ({ types }: Said) => Object.values(types).includes('saved') },
  { field: 'of', kind: 'record', isNeeded: () => true },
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
  const strange = value.several?.find((one) => !Object.hasOwn(value.types, one));
  if (value.required && !isSaved(value))
    refuse('required', 'only saved values can be required; remove it or use "saved" in types');
  if (value.activity && !canBeInActivity(value))
    refuse(
      'activity',
      'only saved values on epics, tasks, and assets can be logged in Activity; remove it or change types',
    );
  if (strange !== undefined) refuse('several', `${strange} is not in types; add it to types or remove it from several`);
}

export const property = own.check(check);

/** One that an extension brings stands right after or before the one it names, such as `priority` or `flags/stripes`. */
export const broughtProperty = brought
  .check(check)
  .refine((one) => one.after === undefined || one.before === undefined, {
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

export type OwnProperty = z.output<typeof property>;
export interface BroughtProperty extends Omit<z.output<typeof broughtProperty>, 'id'>, Entry {}
export interface PropertyKind extends Omit<z.output<typeof propertyKind>, 'id' | 'page' | 'style'>, Entry, Drawing {}

/** What an extension says of each property of its files. */
export const fileProperty = z.discriminatedUnion('kind', [
  z.strictObject({ id: word, name: text, kind: z.enum(PLAIN) }),
  z.strictObject({ id: word, name: text, kind: z.literal('choice'), icon: pillIcon.exactOptional(), choices }),
]);
