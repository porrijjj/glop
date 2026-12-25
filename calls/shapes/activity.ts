/** What happened to a record, and what people and agents said about it. */
import { z } from 'zod';
import { file } from './files.ts';
import { choiceId, commentId, mark, moment, path, workflowId, recordId, share, stepId, validationId } from './ids.ts';

export const who = z.object({
  /** A user, or the plain name of anyone who isn't on the team. */
  by: z.string(),
  /** What else is known, by the ID of a property. */
  info: z.record(z.string(), z.string()),
  /** Ready to show, such as how somebody sent it. */
  note: z.string().exactOptional(),
});

const point = z.tuple([z.number(), z.number(), z.number()]);
/** Where a comment points inside a file. */
const spot = z.object({
  time: z.number().exactOptional(),
  until: z.number().exactOptional(),
  /** Left, top, width and height, each as a share of the picture. */
  box: z.tuple([share, share, share, share]).exactOptional(),
  position: point.exactOptional(),
  object: z.string().exactOptional(),
  clip: z.string().exactOptional(),
  camera: z.object({ position: point, target: point }).exactOptional(),
});

/** The file of an asset a comment is about, as it was then. */
export const about = z.object({ step: stepId, path, mark, spot: spot.exactOptional() });

const reply = z.object({
  id: commentId,
  at: moment,
  who: who.exactOptional(),
  text: z.string().exactOptional(),
  files: z.array(file).exactOptional(),
  /** Whether it resolved the comment or reopened it. Left out when it did neither. */
  resolved: z.boolean().exactOptional(),
});

export const comment = reply.extend({
  about: about.exactOptional(),
  /** The file has changed since. */
  earlier: z.boolean().exactOptional(),
  resolved: z.boolean(),
  /** The oldest first. */
  replies: z.array(reply),
});

/** What one validation found. */
export const result = z.object({
  validation: validationId,
  name: z.string(),
  outcome: z.enum(['pass', 'fail', 'open']),
  finding: z.string(),
  where: z.string().exactOptional(),
  file: path.exactOptional(),
  who: who.exactOptional(),
  evidence: z.array(file),
  /** Each reference once, with the files that are compared with it. */
  compared: z.array(z.object({ reference: file, files: z.array(file) })).exactOptional(),
  /** Passed on as it is, for what an extension adds to the page. */
  data: z.json().exactOptional(),
});

export const review = z.object({
  verdict: z.enum(['approved', 'needs changes']),
  finding: z.string(),
  who,
  at: moment,
  evidence: z.array(file),
});

export const event = z.object({
  id: z.string(),
  at: moment,
  /** Left out when nobody knows. */
  who: who.exactOptional(),
  record: recordId,
  says: z.string(),
  /** Whoever it was given to, whose name ends what it says. */
  whom: recordId.exactOptional(),
  /** Where the record, or the step it is about, stood then. */
  status: choiceId.exactOptional(),
  workflow: workflowId.exactOptional(),
  /** Markdown. */
  text: z.string().exactOptional(),
  files: z.array(file).exactOptional(),
  /** What the reviewer saw. */
  results: z.array(result).exactOptional(),
  /** In the activity of one record a comment is one event with its replies. Anywhere else every reply is one too. */
  comment: comment.exactOptional(),
});

export type Who = z.infer<typeof who>;
export type Spot = z.infer<typeof spot>;
export type Reply = z.infer<typeof reply>;
export type Comment = z.infer<typeof comment>;
export type Result = z.infer<typeof result>;
export type Review = z.infer<typeof review>;
export type Event = z.infer<typeof event>;
