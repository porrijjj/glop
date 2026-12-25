/** Everything somebody can do with comments. */
import { z } from 'zod';
import { call, inProject, record, signed, version } from './call.ts';
import { comment as written, knownSpot } from './shapes/activity.ts';
import { commentId, mark, path, stepId, words } from './shapes/ids.ts';

const said = {
  text: words.optional().describe('What to say, in Markdown. Only files can do without it'),
  files: z
    .array(path)
    .min(1, 'this names no file, so leave it out')
    .optional()
    .describe("Files to show with it, each from the project's folder, or the address of something on a website"),
};
const saysNothing = { error: 'this says nothing, so write a text or name a file' };

const newId = commentId
  .optional()
  .describe('A new ID for this. With one it happens only once, even when it is sent twice');

const answering = {
  ...inProject,
  name: record,
  comment: commentId.describe('The comment'),
  id: newId,
  ...signed,
};

/** The comment with all its replies. */
const gives = z.object({ version, comment: written });

export const comment = call({
  kind: 'change',
  help: 'Comment on an epic, a task or an asset',
  takes: z
    .strictObject({
      ...inProject,
      name: record,
      ...said,
      about: z
        .strictObject({
          path: path.describe('The file of the asset, or only its name when no other file has it'),
          step: stepId.optional().describe('The step it is a file of. Without it, the first that lists the file'),
          mark: mark.optional().describe('The fingerprint of what you saw. Without it, that of the file as it is now'),
          spot: knownSpot.optional().describe('Where in the file'),
        })
        .optional()
        .describe('The file it is about, and where in it'),
      id: newId,
      ...signed,
    })
    .refine((one) => (one.text ?? one.files) !== undefined, saysNothing),
  gives,
});

export const reply = call({
  kind: 'change',
  help: 'Reply to a comment',
  takes: z.strictObject({ ...answering, ...said }).refine((one) => (one.text ?? one.files) !== undefined, saysNothing),
  gives,
});

export const resolve = call({
  kind: 'change',
  help: 'Resolve a comment',
  takes: z.strictObject({ ...answering, text: words.optional().describe('What changed') }),
  gives,
});

export const reopen = call({
  kind: 'change',
  help: 'Reopen a comment',
  takes: z.strictObject({ ...answering, text: words.optional().describe('What is still missing') }),
  gives,
});
