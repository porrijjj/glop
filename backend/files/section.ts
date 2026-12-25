/**
 * What an extension says of each section it brings, in the `sections` of its `extension.json`. The sections of glop say the
 * same of themselves, and nothing else in glop knows one by its name to find out how it works.
 */
import { z } from 'zod';
import { definitions } from '#backend/rules/definitions.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { type Drawing, inFolder, isInOneFolder, notInOneFolder } from './drawn.ts';
import { type Entry, placed } from './entries.ts';
import { tab } from './formats.ts';
import { anyWord, text, word } from './pieces.ts';

const TYPES = definitions.types.map(({ id }) => id).filter((id) => id !== 'event');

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
    /** It is the log of the record: where that stands is beside its name, and people write comments in it. */
    log: z.boolean().exactOptional(),
    /** The JavaScript that draws it, for one that lists nothing. */
    page: inFolder.exactOptional(),
    style: inFolder.exactOptional(),
    /** Only a record that has one of these has it then, so glop loads nothing to find out that it is empty. */
    properties: z.array(anyWord).min(1).exactOptional(),
  })
  .refine((one) => one.after === undefined || one.before === undefined, {
    path: ['before'],
    error: 'use after or before, not both',
  })
  .refine((one) => (one.data === undefined) !== (one.page === undefined), {
    path: ['data'],
    error: 'use data for a list, or page for code of your own',
  })
  .refine((one) => one.data === undefined || (one.by === undefined) !== (one.from === undefined), {
    path: ['by'],
    error: 'name the properties that lead to the record',
  })
  .refine((one) => one.page === undefined || one.properties !== undefined, {
    path: ['properties'],
    error: 'name the properties it is about, since only a record with one of them has it',
  })
  .refine(isInOneFolder, notInOneFolder);

type Listed = Formats['types']['sections'][number];
/** Without `data` and `page` it is one of glop, whose code is in the page already. */
export interface Section extends Partial<Omit<Listed, 'id' | 'name' | 'log'>>, Entry, Drawing {
  readonly name: string;
  readonly log?: boolean;
  readonly types?: readonly string[];
  readonly properties?: readonly string[];
}

const glops = { extension: '', drawing: '', missing: [], folder: () => '' };
/** Those of glop, in the order they always stand in. */
export const SECTIONS: readonly Section[] = placed([
  { ...glops, id: 'problems', name: 'Problems', before: 'open-work' },
  { ...glops, id: 'description', name: 'Description', before: 'open-work' },
  { ...glops, id: 'properties', name: 'Properties', before: 'activity' },
  ...definitions.sections.map((one) => Object.assign({}, glops, one)),
]);
