/** Everything somebody can do with comments. */
import { z } from 'zod';
import { call, inProject, record, signed, version } from './call.ts';
import { comment as written, knownSpot } from './shapes/activity.ts';
import { anyPath, commentId, mark, path, stepId, words } from './shapes/ids.ts';

/** `file` is what can be named to show with it. */
const said = (file: typeof path | typeof anyPath) => ({
  text: words.optional().describe('Comment text, in Markdown. Optional when you pass files'),
  files: z
    .array(file)
    .min(1, 'this names no file, so leave it out')
    .optional()
    .describe("Files to show with it, each from the project's folder, or the address of something on a website"),
});
const saysNothing = { error: 'write a comment or name a file' };

const fileOfAsset = z.strictObject({
  path: path.describe('The asset file, or just its name when no other file shares it'),
  step: stepId.optional().describe('The step it is a file of. Without it, the first that lists the file'),
  mark: mark.optional().describe('The fingerprint of what you saw. Without it, that of the file as it is now'),
  spot: knownSpot.optional().describe('Where in the file'),
});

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

/** The comment with all its replies, also when only one of those changed. */
const gives = z.object({ version, comment: written });

const commenting = (file: typeof path | typeof anyPath) =>
  z
    .strictObject({
      ...inProject,
      name: record,
      ...said(file),
      on: fileOfAsset
        .or(fileOfAsset.shape.path.transform((one): z.output<typeof fileOfAsset> => ({ path: one })))
        .optional()
        .describe('The asset file it is about, or just its name when no other file shares it'),
      id: newId,
      ...signed,
    })
    .refine((one) => (one.text ?? one.files) !== undefined, saysNothing);

export const comment = call({
  kind: 'change',
  help: 'Comment on an epic, a task or an asset',
  words: ['name', 'text'],
  takes: commenting(path),
  fromTerminal: commenting(anyPath),
  gives,
});

const replying = (file: typeof path | typeof anyPath) =>
  z.strictObject({ ...answering, ...said(file) }).refine((one) => (one.text ?? one.files) !== undefined, saysNothing);

export const reply = call({
  kind: 'change',
  help: 'Reply to a comment',
  words: ['name', 'comment', 'text'],
  takes: replying(path),
  fromTerminal: replying(anyPath),
  gives,
});

export const resolve = call({
  kind: 'change',
  help: 'Resolve a comment',
  words: ['name', 'comment', 'text'],
  takes: z.strictObject({ ...answering, text: words.optional().describe('What changed') }),
  gives,
});

export const reopen = call({
  kind: 'change',
  help: 'Reopen a comment',
  words: ['name', 'comment', 'text'],
  takes: z.strictObject({ ...answering, text: words.optional().describe('What is still missing') }),
  gives,
});

const own = { ...inProject, name: record, comment: commentId.describe('Your comment or reply'), ...signed };

export const editComment = call({
  kind: 'change',
  help: 'Change the text of your own comment or reply',
  words: ['name', 'comment', 'text'],
  takes: z.strictObject({ ...own, text: words.describe('All of its new text, in Markdown. Its files stay') }),
  gives,
});

export const deleteComment = call({
  kind: 'change',
  help: 'Delete your own comment or reply',
  words: ['name', 'comment'],
  takes: z.strictObject(own),
  gives,
});
