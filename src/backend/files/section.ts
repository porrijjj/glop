/**
 * What an extension says of each section it brings, in the `sections` of its `extension.json`. The sections of glopper
 * say the same of themselves, and nothing else in glopper knows one by its name to find out how it works.
 */
import { z } from 'zod';
import { definitions } from '#backend/rules/definitions.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { type Drawing, inFolder, isInOneFolder, notInOneFolder } from './drawn.ts';
import { type Entry, placed } from './entries.ts';
import { tab } from './formats.ts';
import { anyWord, text, word } from './pieces.ts';

/** One that tells about other records has no page of its own, so it has no sections either. */
const TYPES = definitions.types.filter(({ about }) => about === undefined).map(({ id }) => id);

const { data, filter, group, nest, sort, views } = tab.shape;
export const section = z
  .strictObject({
    id: word,
    name: text,
    /** The section it stands right after or before, such as `properties` or `flags/signals`. */
    after: anyWord.exactOptional(),
    before: anyWord.exactOptional(),
    /** Only records of these types can have it. */
    types: z
      .array(z.enum(TYPES, `use ${TYPES.join(', ')}`))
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
    /** Only a record that has one of these has it then, so glopper loads nothing to find out that it is empty. */
    properties: z.array(anyWord).min(1).exactOptional(),
  })
  .refine((one) => one.after === undefined || one.before === undefined, {
    path: ['before'],
    error: 'use after or before, not both',
  })
  .refine((one) => (one.data === undefined) !== (one.page === undefined), {
    path: ['data'],
    error: 'specify either data for a record list or page for a custom section',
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
    error: 'list the properties this section reads (it only renders on records that have at least one)',
  })
  .refine(isInOneFolder, notInOneFolder);

type Listed = Formats['types']['sections'][number];
/** Without `data` and `page` it is one of glopper, whose code is in the page already. */
export interface Section extends Partial<Omit<Listed, 'id' | 'name' | 'log'>>, Entry, Drawing {
  readonly name: string;
  /** The one that is the log of the record, which only glopper has. */
  readonly log?: true;
  /** The section it stands right after or before. */
  readonly after?: string;
  readonly before?: string;
  readonly types?: readonly string[];
  readonly properties?: readonly string[];
}

const gloppers = { extension: '', drawing: '', missing: [], folder: () => '' };
/** Those of glopper, in the order they always stand in. */
export const SECTIONS: readonly Section[] = placed([
  { ...gloppers, id: 'problems', name: 'Problems', before: 'open-work' },
  { ...gloppers, id: 'description', name: 'Description', before: 'open-work' },
  { ...gloppers, id: 'properties', name: 'Properties', before: 'activity' },
  ...definitions.sections.map((one) => Object.assign({}, gloppers, one)),
]);
