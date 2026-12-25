/** The projects on this computer, and when each changes. */
import { z } from 'zod';
import { call, version } from './call.ts';
import { projectId, share } from './shapes/ids.ts';

export const projects = call({
  kind: 'ask',
  help: 'List the projects on this computer',
  takes: z.strictObject({}),
  gives: z.object({
    projects: z.array(
      z.object({
        id: projectId,
        name: z.string(),
        /** Where it is on this computer, so two checkouts of one project can be told apart. */
        folder: z.string(),
        /** `reading` while glop reads it for the first time. */
        state: z.enum(['ready', 'reading', 'missing']),
      }),
    ),
  }),
});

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
