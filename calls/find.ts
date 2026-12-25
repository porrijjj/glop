import { z } from 'zod';
import { call, inProject, version } from './call.ts';
import { event } from './shapes/activity.ts';
import { cover } from './shapes/files.ts';
import { choiceId, propertyId, recordId, typeId } from './shapes/ids.ts';
import { names, row, value } from './shapes/records.ts';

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

/** What somebody asked for that means nothing here, a sentence each. The page only leaves it out, and any other way in refuses. */
export const ignored = z.array(z.string()).exactOptional();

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
    .describe(
      'Only records with one of these choices, by their property, such as a status. Without it, those the tab starts with',
    ),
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

/** The most lines one question can name in its stretches. */
const MOST = 1000;

/** Some lines under one heading. One past the end, or under a heading that is gone or folded, has none. */
const stretch = z.strictObject({
  under: key,
  /** Which of the lines there is the first, from 0. */
  from: z.int().min(0),
  take: z.int().min(1).max(200),
  /**
   * What stood there when that number was right: some lines in order, the first of them at `at`. When lines came or went
   * above them, the stretches of this heading move along, by as many as most of these lines did, so none that jumped
   * elsewhere is followed. `moved` says by how many. The first `follow` of a heading counts for all its stretches.
   */
  follow: z.strictObject({ at: z.int().min(0), lines: z.array(key).min(1).max(200) }).optional(),
});

export const find = call({
  kind: 'ask',
  help: 'List epics, tasks and assets, or what happened to them',
  words: ['words...'],
  others: 'filters',
  onlyPage: ['folds', 'stretches', 'headings'],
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
    stretches: z
      .array(stretch)
      .max(500)
      .refine((all) => all.reduce((sum, { take }) => sum + take, 0) <= MOST, `ask for ${MOST} lines at most`)
      .optional()
      .describe('For the page: these lines instead of the first under each heading. Not together with under or from'),
    headings: z
      .boolean()
      .default(true)
      .describe('For the page: false leaves the headings out, to go on in a list that is here already'),
  }),
  gives: z.object({
    version,
    /** How many records match, each counted once, and how many the tab has without the words and filters. */
    count: z.number(),
    of: z.number(),
    /** What the records of the tab are, without the words and filters. While there are none, what they can be. */
    types: z.array(typeId),
    /** The type whose words stand for several of them together. Left out for a single type, and for a mix that is only work. */
    called: typeId.exactOptional(),
    /** What this answer was made with. A filter that no longer fits the others is gone from it. */
    uses: arrangement,
    /** What the tab starts with. */
    starts: arrangement,
    ignored,
    /** Whether records can stand under each other here. Then every row keeps room for an arrow. */
    nests: z.boolean(),
    /** The properties that at least one record found has a value for, in order. */
    columns: z.array(propertyId),
    /**
     * Only for a table: for each column the value that takes the most room among all records found, and the earliest date,
     * since that says whether years show. Also for the name, the status and the type, but not for a share. Left out with the headings.
     */
    widest: z.record(propertyId, value).exactOptional(),
    /** The widest picture of all records found. */
    picture: z.enum(['cover', 'face', 'icon']).nullable(),
    /** Every heading, in order. Empty only when the headings were to be left out. */
    groups: z.array(group),
    /** By how many lines a heading's stretches moved with what they follow. Empty without any. */
    moved: z.record(key, z.number()),
    lines: z.array(z.union([z.object({ ...place, row }), z.object({ ...place, event })])),
    /** Only on a timeline: what stands beside each event of the records it is about. */
    about: z
      .record(recordId, z.object({ cover: cover.exactOptional(), area: choiceId.exactOptional() }))
      .exactOptional(),
    names,
  }),
});
