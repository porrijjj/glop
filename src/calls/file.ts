import { z } from 'zod';
import { call, inProject, record, version } from './call.ts';
import { comment } from './shapes/activity.ts';
import { cover, file as shown } from './shapes/files.ts';
import { path, recordId, stepId } from './shapes/ids.ts';
import { names } from './shapes/records.ts';

/** Answers only for a file that a record or its history lists. Any other isn't there, also when it lies in the project. */
export const file = call({
  kind: 'ask',
  help: 'Show info and comments for a file',
  words: ['path'],
  takes: z.strictObject({
    ...inProject,
    path: path.describe('File path relative to the project folder'),
    name: record.optional().describe('Record that owns the file, if needed to disambiguate'),
    step: stepId.optional().describe('Step of that record'),
  }),
  gives: z.object({
    version,
    file: shown,
    /** The step it is a file of. */
    of: z.object({ record: recordId, step: stepId }).exactOptional(),
    /** All that are about it, also those that are resolved. */
    comments: z.array(comment),
    /** All files of the comment that has it, with this one, in the order it has them. None for any other file. */
    beside: z.array(cover.pick({ path: true, type: true, state: true })),
    /**
     * One to compare it with from each record that shares files with its own, because one uses files of the other or both of a
     * third. That is the one in the same place, or the first of the same type there. Nothing here says that they are the same.
     */
    alike: z.array(z.object({ record: recordId, file: shown })),
    names,
  }),
});

export const play = call({
  kind: 'watch',
  help: 'Run an HTML file with the files that came with it, such as a game, for as long as somebody listens',
  takes: z.strictObject({
    ...inProject,
    path: path.describe('The HTML file'),
    /** The page makes it, so that what it shows goes on when the connection was away for a moment. */
    id: z
      .string()
      .regex(/^[0-9a-f]{32}$/u, 'use 32 random hexadecimal digits')
      .describe('A random ID for this run'),
  }),
  /** Where the page finds the frame around it, once it runs. */
  gives: z.object({ shown: z.string() }),
});
