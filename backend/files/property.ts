/**
 * What the project says of each property it adds, in `properties.json`, and an extension of each that it brings, in the
 * `properties` of its `extension.json`. An extension can also bring kinds of properties, which draw a value their own way.
 */
import { z } from 'zod';
import { chosenIcon } from '#calls/shapes/icons.ts';
import { type Drawing, inFolder, isInOneFolder, notInOneFolder } from './drawn.ts';
import type { Entry } from './entries.ts';
import { anyWord, text, whole, word } from './pieces.ts';

/** How glop saves, sorts and filters a value. */
const KINDS = ['text', 'number', 'share', 'date', 'choice'] as const;
/** Which of them this is. None for one that an extension brings. */
export const kindOfGlop = (kind: string) => KINDS.find((one) => one === kind);
/** The types of records that say themselves what their properties are. */
export const WITH_PROPERTIES = ['epic', 'task', 'asset'] as const;

const choices = z.array(z.strictObject({ id: word, name: text })).min(1);
const said = {
  id: word,
  name: text,
  /** The types of records that can have it. */
  types: z.array(z.enum(WITH_PROPERTIES, `use ${WITH_PROPERTIES.join(', ')}`)).min(1),
  /** One of glop, or one that an extension brings, such as `flags/stripes`. */
  kind: z.union([z.enum(KINDS), whole], `use ${KINDS.join(', ')}, or EXTENSION/ID if it comes from an extension`),
  icon: chosenIcon.exactOptional(),
  choices: choices.exactOptional(),
};

interface Said {
  readonly kind: string;
  readonly icon?: unknown;
  readonly choices?: unknown;
}
const hasChoices = (one: Said) => (one.kind === 'choice') === (one.choices !== undefined);
const needsChoices = { path: ['choices'], error: 'required when kind is choice, and not allowed otherwise' };
const hasPills = (one: Said) => one.icon === undefined || one.kind === 'choice';
const needsPills = { path: ['icon'], error: 'only choice properties can have an icon' };

export const property = z.strictObject(said).refine(hasChoices, needsChoices).refine(hasPills, needsPills);

/** One that an extension brings stands right after or before the one it names, such as `priority` or `flags/stripes`. */
export const broughtProperty = z
  .strictObject({ ...said, after: anyWord.exactOptional(), before: anyWord.exactOptional() })
  .refine(hasChoices, needsChoices)
  .refine(hasPills, needsPills)
  .refine((one) => one.after === undefined || one.before === undefined, {
    path: ['before'],
    error: 'use after or before, not both',
  });

export const propertyKind = z
  .strictObject({
    id: word,
    /** The kind of glop that its values are saved, sorted and filtered as. */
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
  z.strictObject({ id: word, name: text, kind: z.enum(['text', 'number', 'share', 'date']) }),
  z.strictObject({ id: word, name: text, kind: z.literal('choice'), icon: chosenIcon.exactOptional(), choices }),
]);
