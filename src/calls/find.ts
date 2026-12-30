import { z } from 'zod';
import { call, inProject, me, version } from './call.ts';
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
  /** What leaves records out, in the same words. */
  not: filters,
  group: grouping,
  sort: propertyId,
  down: z.boolean(),
});

/** What somebody asked for that means nothing here, a sentence each. The page only leaves it out, and any other way in refuses. */
export const ignored = z.array(z.string()).exactOptional();

/** What picks records. `choices` takes the same. */
export const wanted = {
  ...inProject,
  me,
  words: z.string().optional().describe('Search terms (all must match)'),
  tab: z.string().optional().describe('Limit to a tab (PAGE/TAB) or a record section (ID/SECTION)'),
  filters: filters
    .optional()
    .describe(
      'Filter by property values, such as status. Use me for the current user in user filters. Defaults to the tab’s starting filters',
    ),
  not: filters
    .optional()
    .describe('Exclude records matching a property value, such as --not status=done. Use none for no value'),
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

/** How many of a list an answer has, unless somebody asks for more or fewer. */
export const TAKEN = 50;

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
  help: 'List work, users, or activity',
  words: ['words...'],
  others: 'filters',
  onlyPage: ['folds', 'stretches', 'headings', 'keep'],
  takes: z.strictObject({
    ...wanted,
    records: z.array(recordId).optional().describe('Only these'),
    view: z
      .string()
      .optional()
      .describe('View to format for, such as list or board; only changes headings and nesting'),
    group: grouping.optional().describe('Group results by this property, or none'),
    sort: propertyId.optional().describe('Sort results by this property'),
    down: z.boolean().optional().describe('Sort descending (highest or newest first)'),
    keep: z
      .array(z.string())
      .optional()
      .describe('For the page: events that stay, whatever the words and filters say, since somebody writes under them'),
    folds: z
      .array(z.strictObject({ key, open: z.boolean(), all: z.boolean().optional() }))
      .optional()
      .describe(
        'What to fold or open, one after another. All means everything under it too, and an empty key is the whole list',
      ),
    take: z.int().min(1).max(200).default(TAKEN).describe('Maximum results per group (at most 200 total)'),
    under: key.optional().describe('Continue listing under this heading only'),
    from: z
      .union([z.int().min(0), z.string()])
      .optional()
      .describe(
        'Continue from this position, line key, record, or event (for a reply, its comment). Returns headings only if it is gone or folded',
      ),
    stretches: z
      .array(stretch)
      .max(500)
      .refine((all) => all.reduce((sum, { take }) => sum + take, 0) <= MOST, `request at most ${MOST} lines`)
      .optional()
      .describe(
        'For the page: these lines instead of the first under each heading, unless the list ends before them. Not together with under or from',
      ),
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
     * Only for a view with a column for each property: for each of them the value that takes the most room among all records found, and the earliest date,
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
    /** Only for what happened: what stands beside each event of the records it is about. */
    about: z
      .record(recordId, z.object({ cover: cover.exactOptional(), subtype: choiceId.exactOptional() }))
      .exactOptional(),
    names,
  }),
});
