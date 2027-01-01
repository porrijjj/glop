import { z } from 'zod';
import { call, inProject, me, record, version } from './call.ts';
import { comment as written } from './shapes/activity.ts';
import { earlierFiles, foundAbout, workflow } from './shapes/workflow.ts';
import { file } from './shapes/files.ts';
import { commentId, mark, path, stepId, words } from './shapes/ids.ts';
import { looked } from './shapes/looked.ts';
import { names, row } from './shapes/records.ts';

export const show = call({
  kind: 'ask',
  help: 'Show full details for a record',
  words: ['name'],
  takes: z
    .strictObject({
      ...inProject,
      me,
      name: record,
      stage: words.optional().describe('Show a stage in full (ID or name)'),
      part: words.optional().describe('Show a part instead of the whole record (ID or name)'),
      revision: looked(path)
        .revision.optional()
        .describe('Show one revision of the stage in full (from Earlier revisions)'),
      comment: commentId.optional().describe('Show only one comment or reply'),
      all: z
        .boolean()
        .optional()
        .describe('Also show what is hidden from a reviewer until they have looked at the files'),
    })
    .refine(({ comment, stage, part, all }) => comment === undefined || (stage ?? part ?? all) === undefined, {
      error: 'cannot be combined with --stage, --part, or --all',
      path: ['comment'],
    })
    .refine(({ revision, stage }) => revision === undefined || stage !== undefined, {
      error: 'requires --stage',
      path: ['revision'],
    }),
  gives: z.object({
    version,
    row,
    /** Its whole description, in Markdown. */
    about: z.string().exactOptional(),
    /** How an agent works, in Markdown. */
    instructions: z.string().exactOptional(),
    /** Where it is saved. Left out for what an extension brings. */
    path: path.exactOptional(),
    /** Why somebody has to be named for the next move, and how. A step says its own. */
    unnamed: z.string().exactOptional(),
    /** Its lists, such as Work and Activity, in order, those of its sections and then those of its tabs. `find` has what is in them. One with nothing in it isn't there. */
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
    /** Only of a record with stages whose steps are known. */
    workflow: workflow.exactOptional(),
    /** The one that was asked for. Then `workflow` has only that, those it waits for and those whose reviews matter to it. */
    step: stepId.exactOptional(),
    /** The revision of that step that was asked for. */
    revision: mark.exactOptional(),
    /** What was found about that revision. */
    found: foundAbout.exactOptional(),
    /** What that step had before the files it has now, the newest first. */
    earlierFiles: z.array(earlierFiles).exactOptional(),
    /**
     * What is left out here, since whoever asks has to review a step and should look at its files first: what others said since
     * its last review. With `revision` it says only what is left out about that one. Left out when that is nothing.
     */
    hidden: z
      .object({
        /** Whether the maker had something to say. */
        note: z.boolean(),
        results: z.number(),
        /** Also replies. */
        comments: z.array(commentId),
      })
      .exactOptional(),
    /** The one that was asked for. A reply stands alone under its comment. Nothing else about the record is there then. */
    comment: written.exactOptional(),
    names,
  }),
});
