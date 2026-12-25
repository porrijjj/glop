import { z } from 'zod';
import { call, version } from './call.ts';
import { projectId, share } from './shapes/ids.ts';

export const watch = call({
  kind: 'watch',
  help: 'Say when a project has changed',
  takes: z.strictObject({ project: projectId.optional().describe('Only this one') }),
  /** The first ones are how each project is now. */
  gives: z.object({
    project: projectId,
    /** None until glop has read it once. */
    version: version.nullable(),
    /** How much of it is read, while that is the first time. */
    read: share.exactOptional(),
  }),
});
