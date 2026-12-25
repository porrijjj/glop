import { z } from 'zod';
import { call, inProject, version } from './call.ts';
import { event } from './shapes/activity.ts';
import { choiceId, propertyId, recordId, typeId } from './shapes/ids.ts';
import { names, row } from './shapes/records.ts';

/** Where a heading or a line stands in this list. A record that sits under two others is there twice, with two keys. */
const key = z.string().brand<'Key'>();

const filters = z.record(propertyId, z.array(choiceId));

const grouping = propertyId.or(z.literal('none'));

/** What decides which records are there, and in which order. */
const arrangement = z.object({
  filters,
  group: grouping,
  sort: propertyId,
  down: z.boolean(),
});

/** What picks records. `choices` takes the same. */
export const wanted = {
  ...inProject,
  words: z.string().optional().describe('Words that all have to be in it'),
  tab: z
    .string()
    .optional()
    .describe('Only what is in this tab, as PAGE/TAB, or in this section of a record, as ID/SECTION'),
  filters: filters
    .optional()
    .describe('For each property the choices of which it has one. Without it, those the tab starts with'),
};

const group = z.object({
  key,
  /** The property and the choice it is for. Left out when nothing splits the records, and then it is the only one. */
  value: z.object({ property: propertyId, choice: choiceId }).exactOptional(),
  depth: z.number(),
  /** How many records have that value. */
  count: z.number(),
  /** How many lines stand under it now, so there is room for them before they are here. */
  lines: z.number(),
  open: z.boolean(),
  /** When the choice is a record, such as an epic, its heading is the row of that record. */
  row: row.exactOptional(),
});

const place = {
  key,
  /** The heading it stands under. */
  under: key,
  /** Which of the lines there it is, from 0. */
  at: z.number(),
  /** How many records it stands under. */
  depth: z.number(),
  /** How many stand right under it. */
  children: z.number(),
  open: z.boolean(),
};

export const find = call({
  kind: 'ask',
  help: 'List epics, tasks and assets, or what happened to them',
  takes: z.strictObject({
    ...wanted,
    records: z.array(recordId).optional().describe('Only these'),
    view: z
      .enum(['list', 'grid', 'table', 'board', 'timeline'])
      .optional()
      .describe('For which view. It only decides the headings and what stands under what'),
    group: grouping.optional().describe('A heading for each choice of this property, or none'),
    sort: propertyId.optional().describe('Order them by this property'),
    down: z.boolean().optional().describe('The highest or newest first'),
    folds: z
      .array(z.strictObject({ key, open: z.boolean(), all: z.boolean().optional() }))
      .optional()
      .describe(
        'What to fold or open, one after another. All means everything under it too, and an empty key is the whole list',
      ),
    take: z.int().min(1).max(200).default(50).describe('How many under each heading, and never more than 200 in all'),
    under: key.optional().describe('Go on under this heading only'),
    from: z
      .union([z.int().min(0), key, recordId])
      .optional()
      .describe(
        'Go on from this place, from the line with this key, or from this record. If it is gone or folded away, all headings come without lines',
      ),
  }),
  gives: z.object({
    version,
    /** How many records match, each counted once, and how many the tab has without the words and filters. */
    count: z.number(),
    of: z.number(),
    /** What the records of the tab are, without the words and filters. */
    types: z.array(typeId),
    /** What this answer was made with. A filter that no longer fits the others is gone from it. */
    uses: arrangement,
    /** What the tab starts with. */
    starts: arrangement,
    /** The properties that at least one record found has a value for, in order. */
    columns: z.array(propertyId),
    /** The widest picture of all records found. */
    picture: z.enum(['cover', 'face', 'icon']).nullable(),
    /** Every heading, in order. */
    groups: z.array(group),
    lines: z.array(z.union([z.object({ ...place, row }), z.object({ ...place, event })])),
    names,
  }),
});
