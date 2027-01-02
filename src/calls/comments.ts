/** Everything somebody can do with comments. */
import { z } from 'zod';
import { call, inProject, record, signed, version } from './call.ts';
import { comment as written, knownSpot, spot } from './shapes/activity.ts';
import { OPENS_ONE, opening, opensOne } from './shapes/program.ts';
import { anyPath, commentId, draftId, fileTypeId, mark, path, recordId, option, stepId, words } from './shapes/ids.ts';

/** `file` is what can be named to show with it. */
const said = (file: typeof path) => ({
  text: words.optional().describe('Comment text, in Markdown. Optional when you pass files'),
  files: z
    .array(file)
    .min(1, 'provide at least one file or omit this option')
    .optional()
    .describe(
      'Project file paths or web URLs to attach to the comment, along with the files they need. Files are copied into the record’s folder unless they are already where the record keeps its files. A folder that contains index.html attaches everything in it; for a game, name its folder',
    ),
  ...opening,
  options: z
    .array(option)
    .min(1, 'provide at least one option, or omit this flag')
    .max(5, 'use at most 5 options')
    .refine((all) => new Set(all).size === all.length, 'options must be unique')
    .optional()
    .describe('Add an answer option to ask a question, such as "👍 lgtm" (up to 5 options, max 40 characters each)'),
  for: z
    .array(words)
    .min(1, 'provide at least one user or omit this option')
    .optional()
    .describe('Team user who needs to answer (required with --options)'),
});

interface Said {
  text?: string | undefined;
  added?: readonly unknown[] | undefined;
  files?: readonly string[] | undefined;
  program?: string | undefined;
  options?: readonly string[] | undefined;
  for?: readonly string[] | undefined;
}
/** Something is said, and a question says both what somebody can answer and who should. */
const whole = <Of extends z.ZodType<Said>>(shape: Of) =>
  shape
    .refine((one) => (one.text ?? one.files ?? one.added) !== undefined, {
      error: 'provide comment text or at least one file',
    })
    .refine(opensOne, OPENS_ONE)
    .refine((one) => one.options === undefined || one.for !== undefined, {
      error: 'specify who must answer with --for when using --options',
      path: ['for'],
    })
    .refine((one) => one.for === undefined || one.options !== undefined, {
      error: 'a question requires at least one option (use --options)',
      path: ['options'],
    });

const fileOfRecord = z.strictObject({
  path: path.describe('File path, or file name if unique'),
  step: stepId.optional().describe('Step containing the file. Omit to use the first matching step'),
  mark: mark.optional().describe('SHA-256 fingerprint of the file version reviewed. Defaults to the current file'),
  spot: knownSpot.optional().describe('Location or timestamp inside the file'),
});

const once = {
  id: commentId.optional().describe('Optional idempotency ID so retries do not duplicate the comment'),
};
/** What is saved has an ID made from this and the words, so the same ones are saved once, whichever window sends them. */
const drafted = { draft: draftId.optional().describe('Draft these words are from') };
/** Files that the page brought before. It never says where one is. */
const adding = {
  ...drafted,
  added: z.array(draftId).min(1).optional().describe('Files that were added to the draft'),
};
const onlyPage = ['draft'] as const;
const onlyPageAdds = ['draft', 'added'] as const;

const answering = {
  ...inProject,
  name: record,
  comment: commentId.describe('The comment'),
  ...once,
  ...signed,
};

/** The comment with all its replies, also when only one of those changed. */
const gives = z.object({
  version,
  comment: written,
  /** The comment or the reply that is new with this. */
  said: commentId.exactOptional(),
  /** What one of its files needs or loads and that isn't attached with it, one sentence each. */
  lacking: z.array(z.string()).exactOptional(),
});
/** The same from what says how something should be. `isNew` is whether that changed anything, or it was so already. */
const settled = gives.extend({ isNew: z.boolean() });

const commenting = (file: typeof path) =>
  whole(
    z.strictObject({
      ...inProject,
      name: record,
      ...said(file),
      on: fileOfRecord
        .or(fileOfRecord.shape.path.transform((one): z.output<typeof fileOfRecord> => ({ path: one })))
        .optional()
        .describe('File path, or file name if unique'),
      ...once,
      ...adding,
      ...signed,
    }),
  );

export const comment = call({
  kind: 'change',
  help: 'Add a comment to a record',
  words: ['name', 'text'],
  onlyPage: onlyPageAdds,
  takes: commenting(path),
  fromTerminal: commenting(anyPath),
  gives,
});

const replying = (file: typeof path) => whole(z.strictObject({ ...answering, ...adding, ...said(file) }));

export const reply = call({
  kind: 'change',
  help: 'Reply to a comment',
  words: ['name', 'comment', 'text'],
  onlyPage: onlyPageAdds,
  takes: replying(path),
  fromTerminal: replying(anyPath),
  gives,
});

export const resolve = call({
  kind: 'change',
  help: 'Resolve a comment',
  words: ['name', 'comment', 'text'],
  takes: z.strictObject({ ...answering, text: words.optional().describe('Optional note on what changed') }),
  gives: settled,
});

export const reopen = call({
  kind: 'change',
  help: 'Reopen a comment',
  words: ['name', 'comment', 'text'],
  takes: z.strictObject({ ...answering, text: words.optional().describe('Optional note on why it was reopened') }),
  gives: settled,
});

const own = { ...inProject, name: record, comment: commentId.describe('ID of your comment or reply'), ...signed };

export const editComment = call({
  kind: 'change',
  help: 'Edit the text of your own comment or reply',
  words: ['name', 'comment', 'text'],
  onlyPage,
  takes: z.strictObject({
    ...own,
    ...drafted,
    text: z
      .string()
      .describe(
        'Replacement comment text in Markdown. Attached files are kept; text can be empty only if the comment has files',
      ),
  }),
  gives,
});

export const deleteComment = call({
  kind: 'change',
  help: 'Delete your own comment or reply',
  words: ['name', 'comment'],
  takes: z.strictObject(own),
  gives: settled,
});

const asked = {
  ...inProject,
  name: record,
  comment: commentId.describe('ID of the comment or reply that asks the question'),
  ...signed,
};

export const answer = call({
  kind: 'change',
  help: 'Answer a question with one of its options, or change your answer',
  words: ['name', 'comment', 'option', 'text'],
  onlyPage: onlyPageAdds,
  takes: z.strictObject({
    ...asked,
    ...adding,
    option: words.describe('Option to choose, or "other"'),
    text: words.optional().describe('Your answer in Markdown, posted as a reply (only with "other")'),
  }),
  gives: settled,
});

export const deleteAnswer = call({
  kind: 'change',
  help: 'Remove your answer to a question',
  words: ['name', 'comment'],
  takes: z.strictObject(asked),
  gives: settled,
});

export const closeQuestion = call({
  kind: 'change',
  help: 'Close your own question once you have read the answers and know what to do, or when you no longer need them. Answers stay visible',
  words: ['name', 'comment'],
  takes: z.strictObject(asked),
  gives: settled,
});

const reacting = {
  ...inProject,
  name: record,
  comment: commentId.describe('ID of the comment or reply'),
  emoji: words.describe('A single emoji, such as 👀'),
  ...signed,
};

export const react = call({
  kind: 'change',
  help: 'React to a comment or reply with an emoji',
  words: ['name', 'comment', 'emoji'],
  takes: z.strictObject(reacting),
  gives: settled,
});

export const deleteReaction = call({
  kind: 'change',
  help: 'Remove your reaction from a comment or reply',
  words: ['name', 'comment', 'emoji'],
  takes: z.strictObject(reacting),
  gives: settled,
});

/** The most bytes of a file that somebody adds on the page. GitHub takes none that is larger. */
export const LARGEST = 100_000_000;

/** A file that is added to it, which Glopper has already. */
const added = z.strictObject({
  id: draftId,
  name: words,
  bytes: z.number(),
  /** None for one that nobody can show. */
  type: fileTypeId.nullable(),
});
export type Added = z.infer<typeof added>;

/** What somebody writes and hasn't sent. It is on this computer only, and in no project. */
const draft = z.strictObject({
  id: draftId,
  /** Empty when there are only files. */
  text: z.string(),
  files: z.array(added).min(1).exactOptional(),
  /** What in a file it is about. */
  spot: spot.exactOptional(),
});
/** Which window wrote it, and how often that one had written before. */
const turn = z.strictObject({ window: words, turn: z.number() });
/** One that Glopper has. */
const kept = draft.extend({ from: turn });
export type Draft = z.infer<typeof kept>;

/** Whoever writes. */
const by = recordId.describe('User ID');

export const drafts = call({
  kind: 'watch',
  help: 'List unsent comments',
  takes: z.strictObject({ ...inProject, by }),
  /** All of them, by where they are written. Windows that didn't know of each other can each have one there. None for anybody but the user of this computer. */
  gives: z.object({ drafts: z.record(z.string(), z.array(kept)), why: z.string().exactOptional() }),
});

export const keepDraft = call({
  kind: 'change',
  help: 'Keep an unsent comment',
  takes: z.strictObject({
    ...inProject,
    by,
    place: words.describe('Where it is written: KIND/RECORD, and what else tells it from others there'),
    draft: draft.nullable().describe('What it says now. None forgets it'),
    from: turn.describe('Who writes this'),
    was: z.array(turn).describe('Who wrote what this window knew there'),
  }),
  /** All that is there now, also what another window wrote meanwhile. */
  gives: z.object({ now: z.array(kept) }),
});
