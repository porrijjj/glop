import { z } from 'zod';
import { call } from './call.ts';
import { projectId } from './shapes/ids.ts';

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
