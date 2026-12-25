/** Everything somebody can do with comments. */
import { z } from 'zod';
import { call, inProject, record, signed, version } from './call.ts';
import { about, comment as written } from './shapes/activity.ts';
import { commentId } from './shapes/ids.ts';

const text = z.string().describe('What to say, in Markdown');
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
  takes: z.strictObject({
    ...inProject,
    name: record,
    text,
    about: about.optional().describe('The file it is about, and where in it'),
    id: newId,
    ...signed,
  }),
  gives,
});

export const reply = call({
  kind: 'change',
  help: 'Reply to a comment',
  takes: z.strictObject({ ...answering, text }),
  gives,
});

export const resolve = call({
  kind: 'change',
  help: 'Resolve a comment',
  takes: z.strictObject({ ...answering, text: text.optional().describe('What changed') }),
  gives,
});

export const reopen = call({
  kind: 'change',
  help: 'Reopen a comment',
  takes: z.strictObject({ ...answering, text: text.optional().describe('What is still missing') }),
  gives,
});
