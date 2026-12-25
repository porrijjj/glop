/**
 * What an extension says of each view it brings, in the `views` of its `extension.json`. The views of glop say the same of
 * themselves, and nothing else in glop knows one by its name to find out how it works.
 */
import { z } from 'zod';
import { iconName } from '#calls/shapes/icons.ts';
import { type Drawing, inFolder, isInOneFolder, notInOneFolder } from './drawn.ts';
import type { Entry } from './entries.ts';
import { anyWord, text, word } from './pieces.ts';

export const view = z
  .strictObject({
    id: word,
    /** What people call it, such as "Board". */
    name: text,
    icon: iconName,
    /** The view it stands right after or before where a tab has both, such as `board` or `flags/pennants`. */
    after: anyWord.exactOptional(),
    before: anyWord.exactOptional(),
    /**
     * How the records of a tab stand in it: in `groups` one after another, in `columns` side by side, or in `days`, which
     * are only for what happened. With `none` it shows no records, and stands alone in a tab that has none either.
     */
    lines: z.enum(['groups', 'columns', 'days', 'none']),
    /** A group can hold other groups, and a record those that belong to it. */
    nests: z.boolean().exactOptional(),
    /** It has a column for each property, so glop tells it the widest value of each. */
    widest: z.boolean().exactOptional(),
    /** Where a click opens a record: beside the view, or over it. Only one without records says nothing here. */
    opens: z.enum(['beside', 'over']).exactOptional(),
    /** The JavaScript that draws it. */
    page: inFolder,
    /** How it looks. */
    style: inFolder.exactOptional(),
  })
  .refine(({ after, before }) => after === undefined || before === undefined, {
    path: ['before'],
    error: 'use after or before, not both',
  })
  .refine(({ lines, opens }) => lines === 'none' || opens !== undefined, {
    path: ['opens'],
    error: 'use beside or over to say where a click opens a record',
  })
  .refine(({ lines, opens, nests, widest }) => lines !== 'none' || (opens ?? nests ?? widest) === undefined, {
    path: ['lines'],
    error: 'a view without records has no opens, nests or widest, so remove them',
  })
  .refine(isInOneFolder, notInOneFolder);

/** Without a `page` it is one of glop, whose code is in the page already. */
export interface View extends Omit<z.output<typeof view>, 'id' | 'page' | 'style'>, Entry, Drawing {}

/** One that shows the records of a tab. */
export interface RecordView extends View {
  readonly lines: Exclude<View['lines'], 'none'>;
  readonly opens: NonNullable<View['opens']>;
}
export const hasRecords = (one: View): one is RecordView => one.lines !== 'none';

const glops = { extension: '', drawing: '', missing: [], folder: () => '' };
/** Those of glop, in the order they are always offered. */
export const VIEWS: readonly RecordView[] = [
  { ...glops, id: 'list', name: 'List', icon: 'list', lines: 'groups', nests: true, opens: 'beside' },
  { ...glops, id: 'grid', name: 'Grid', icon: 'grid', lines: 'groups', opens: 'over' },
  { ...glops, id: 'table', name: 'Table', icon: 'table', lines: 'groups', nests: true, widest: true, opens: 'over' },
  { ...glops, id: 'board', name: 'Board', icon: 'board', lines: 'columns', opens: 'over' },
  { ...glops, id: 'timeline', name: 'Timeline', icon: 'clock', lines: 'days', opens: 'over' },
];
