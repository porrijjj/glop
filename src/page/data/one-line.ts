import { z } from 'zod';
import { projectId, recordId } from '#calls/shapes/ids.ts';

/** A line in the activity of a record, by the ID that it has there, and what the record was called. */
export const oneLine = z.object({ project: projectId, record: recordId, name: z.string(), at: z.string() });
export type OneLine = z.infer<typeof oneLine>;
