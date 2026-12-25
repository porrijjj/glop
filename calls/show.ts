import { z } from 'zod';
import { call, inProject, record, version } from './call.ts';
import { asset, handIn } from './shapes/asset.ts';
import { file } from './shapes/files.ts';
import { path, stepId, words } from './shapes/ids.ts';
import { names, row } from './shapes/records.ts';

export const show = call({
  kind: 'ask',
  help: 'Show all there is to know about a record',
  words: ['name'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    stage: words.optional().describe('Only this stage of an asset, with all there is to know: its ID or name'),
    part: words.optional().describe('The part, when the stage is not that of the whole asset: its ID or name'),
    fresh: z
      .boolean()
      .optional()
      .describe('Leave out what the maker and others say about the files, for a reviewer who has not looked yet'),
  }),
  gives: z.object({
    version,
    row,
    /** Its whole description, in Markdown. */
    about: z.string().exactOptional(),
    /** Where it is saved. Left out for what an extension brings. */
    path: path.exactOptional(),
    /** Its lists, such as Work and Activity, in order. `find` has what is in them. One with nothing in it isn't there. */
    sections: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        count: z.number(),
        /** What it names that the project doesn't have. */
        lost: z.array(z.string()).exactOptional(),
      }),
    ),
    problems: z.array(z.string()),
    files: z.array(file).exactOptional(),
    /** Only of an asset whose steps are known. */
    asset: asset.exactOptional(),
    /** The one that was asked for. Then the asset has only that, those it waits for and those whose approvals matter to it. */
    step: stepId.exactOptional(),
    /** What was handed in for that step before, the newest first. */
    handIns: z.array(handIn).exactOptional(),
    names,
  }),
});
