import { z } from 'zod';
import { call, inProject, record, version } from './call.ts';
import { comment } from './shapes/activity.ts';
import { file as shown } from './shapes/files.ts';
import { path, recordId, stepId } from './shapes/ids.ts';
import { names } from './shapes/records.ts';

/** Answers only for a file that a record or its history lists. Any other isn't there, also when it lies in the project. */
export const file = call({
  kind: 'ask',
  help: 'Show what is known about a file',
  words: ['path'],
  takes: z.strictObject({
    ...inProject,
    path: path.describe("The file, from the project's folder"),
    name: record.optional().describe('The record it belongs to, when only that tells it apart'),
    step: stepId.optional().describe('The step of that record'),
  }),
  gives: z.object({
    version,
    file: shown,
    /** The step it is a file of. */
    of: z.object({ record: recordId, step: stepId }).exactOptional(),
    /** All that are about it, also those that are resolved. */
    comments: z.array(comment),
    /** The same file in each fork it can be compared with. */
    alike: z.array(z.object({ record: recordId, file: shown })),
    names,
  }),
});
