/**
 * What an extension says of each section of Details it brings, in the `sections` of its `extension.json`, and in the same
 * words of each tab beside Details, in its `tabs`. Those of Glopper say the same of themselves, and nothing else in Glopper
 * knows one by its name to find out how it works.
 */
import { z } from 'zod';
import { definitions, type SectionOfRecords } from '#backend/rules/definitions.ts';
import { eitherOf } from '#backend/rules/lists.ts';
import { type Drawing, inFolder, isInOneFolder, notInOneFolder } from './drawn.ts';
import { type Entry, placed } from './entries.ts';
import { tab } from './formats.ts';
import { anyWord, text, whole, word } from './pieces.ts';

/** Something that happened has no page of its own, so it has neither. */
const TYPES = definitions.types.filter(({ happened }) => happened !== true).map(({ id }) => id);

const { data, filter, group, nest, sort, views } = tab.shape;
const SHAPE = {
  id: word,
  name: text,
  /** The other one it stands right after or before, such as the section `properties` or `flags/signals`. */
  after: anyWord.exactOptional(),
  before: anyWord.exactOptional(),
  /** Only records of these types can have it. */
  types: z
    .array(z.union([z.enum(TYPES), whole], `use ${eitherOf([...TYPES, 'EXTENSION/ID if it comes from an extension'])}`))
    .min(1)
    .exactOptional(),
  /** What it lists, like a tab. */
  data,
  filter,
  group,
  nest,
  sort,
  views,
  /** It lists what has this record as any of these properties, */
  by: z.array(anyWord).min(1).exactOptional(),
  /** or what this record names itself. */
  from: z.literal('mentions').exactOptional(),
  /** The JavaScript that draws it, for one that lists nothing. */
  page: inFolder.exactOptional(),
  style: inFolder.exactOptional(),
  /** Only a record that has one of these has it then, so Glopper loads nothing to find out that it is empty. */
  properties: z.array(anyWord).min(1).exactOptional(),
};
const describedAs = (what: 'section' | 'tab') =>
  z
    .strictObject(SHAPE)
    .refine((one) => one.after === undefined || one.before === undefined, {
      path: ['before'],
      error: 'use after or before, not both',
    })
    .refine((one) => (one.data === undefined) !== (one.page === undefined), {
      path: ['data'],
      error: `specify either data for a record list or page for a custom ${what}`,
    })
    .refine((one) => one.by === undefined || one.from === undefined, {
      path: ['from'],
      error: 'use either by or from, not both',
    })
    .refine((one) => one.data === undefined || one.by !== undefined || one.from !== undefined, {
      path: ['by'],
      error: 'specify by or from to select related records',
    })
    .refine((one) => one.page === undefined || one.properties !== undefined, {
      path: ['properties'],
      error: `list the properties this ${what} reads (it only renders on records that have at least one)`,
    })
    .refine(isInOneFolder, notInOneFolder);

export const section = describedAs('section');
/** A tab of an open record. It has the whole room under the row of tabs. */
export const recordTab = describedAs('tab');

/** A section or a tab of an open record. Without `data` and `page` it is one of Glopper, whose code is in the page already. */
export interface Section extends Partial<Omit<SectionOfRecords, 'id' | 'name' | 'log'>>, Entry, Drawing {
  readonly name: string;
  /** The one that is the log of the record, which only Glopper has. */
  readonly log?: true;
  /** The other one it stands right after or before. */
  readonly after?: string;
  readonly before?: string;
  readonly types?: readonly string[];
  readonly properties?: readonly string[];
}

const gloppers = { extension: '', drawing: '', missing: [], folder: () => '' };
const ownOf = (all: typeof definitions.sections) => all.map((one): Section => Object.assign({}, gloppers, one));
/** The sections of Glopper, in the order they always stand in. */
export const SECTIONS: readonly Section[] = placed([
  { ...gloppers, id: 'problems', name: 'Problems', before: 'guides' },
  { ...gloppers, id: 'description', name: 'Description', before: 'guides' },
  { ...gloppers, id: 'instructions', name: 'Instructions', before: 'guides' },
  { ...gloppers, id: 'properties', name: 'Properties', before: 'activity' },
  ...ownOf(definitions.sections),
]);
/** And its tabs, between Details and the stages of a record. */
export const RECORD_TABS: readonly Section[] = ownOf(definitions.tabs);
