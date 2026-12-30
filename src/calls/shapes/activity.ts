/** What happened to a record, and what people and agents said about it. */
import { z } from 'zod';
import { file, since } from './files.ts';
import {
  choiceId,
  commentId,
  eventId,
  mark,
  moment,
  path,
  propertyId,
  recordId,
  share,
  stepId,
  validationId,
  words,
  workflowId,
} from './ids.ts';
import { userType, value } from './records.ts';

const known = {
  /** What else is known, by the ID of a property. */
  info: z.record(propertyId, z.string()),
  /** Ready to show, such as how somebody sent it. */
  note: z.string().exactOptional(),
};
/** Somebody on the team, or the plain name of anyone else. */
export const who = z.union([
  z.strictObject({ user: recordId, ...known }),
  z.strictObject({ name: z.string(), ...known }),
]);

const seconds = z.number().min(0);
const point = z.tuple([z.number(), z.number(), z.number()]);
/**
 * Where a comment points inside a file, as the type of that file says it. One that its type doesn't understand counts as
 * about the whole file.
 */
export const spot = z.record(z.string(), z.json());
/** The spots somebody can write: a time, an area of a picture or a place on a model. */
export const knownSpot = z
  .strictObject({
    time: seconds.exactOptional(),
    until: seconds.exactOptional(),
    /** Left, top, width and height, each as a share of the picture. */
    box: z.tuple([share, share, share, share]).exactOptional(),
    position: point.exactOptional(),
    object: words.exactOptional(),
    clip: words.exactOptional(),
    /** From where somebody saw it. */
    camera: z.strictObject({ position: point, target: point }).exactOptional(),
  })
  .refine((one) => (one.time ?? one.box ?? one.position) !== undefined, {
    error: 'spot must include a time, box, or position (or omit it)',
  })
  .refine((one) => one.time !== undefined || (one.until ?? one.clip) === undefined, {
    error: 'until and clip require time',
  })
  .refine((one) => one.position !== undefined || (one.object ?? one.camera) === undefined, {
    error: 'object and camera require position',
  });

/** The file of an asset a comment is about, as it was then. */
const commented = z.object({
  step: stepId,
  path,
  /** What the asset calls it now, or the last part of its path. */
  name: z.string(),
  mark,
  spot: spot.exactOptional(),
});

/** What somebody can answer with one click, and who has. */
const question = z.object({
  /** The comment or the reply that asks it. */
  id: commentId,
  /** Until it is closed anybody can answer it, or change their answer. */
  stands: z.enum(['awaiting', 'answered', 'closed']),
  /** The same in words. */
  says: z.string(),
  /** Of those it is for: whoever has not answered. None once all have. */
  missing: z.array(recordId),
  options: z.array(z.object({ text: z.string(), by: z.array(recordId) })),
  /** Whoever says something else, in a reply. */
  other: z.array(recordId),
});

/** Everybody who chose an emoji for it. */
const reaction = z.object({ emoji: z.string(), by: z.array(choiceId) });

const reply = z.object({
  id: commentId,
  at: moment,
  who: who.exactOptional(),
  text: z.string().exactOptional(),
  files: z.array(file).exactOptional(),
  /** Whether it resolved the comment or reopened it. Left out when it did neither. */
  resolved: z.boolean().exactOptional(),
  /** Whoever wrote it has changed its words since. */
  edited: z.literal(true).exactOptional(),
  /** Whoever wrote it has taken it back. Then it has no words and no files, and nobody can answer it. */
  deleted: z.literal(true).exactOptional(),
  question: question.exactOptional(),
  /** In the order they were first chosen. */
  reactions: z.array(reaction).exactOptional(),
});

export const comment = reply.extend({
  file: commented.exactOptional(),
  /** What became of the file since. None while the asset has it as it was. */
  state: since.exactOptional(),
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
  /** The one file it is about, by the name it had then, and what became of it since. */
  file: z.object({ path, name: z.string(), state: since.exactOptional() }).exactOptional(),
  /** Whoever recorded it, when that is known, and when they did. */
  who: who.exactOptional(),
  /** What decided it, when `who` only ran it, with the version of its extension. */
  tool: z.object({ name: z.string(), version: z.string().exactOptional() }).exactOptional(),
  at: moment,
  evidence: z.array(file),
  /** Each reference once, with the files that are compared with it. */
  compared: z.array(z.object({ reference: file, files: z.array(file) })).exactOptional(),
  /** Passed on as it is, for what an extension adds to the page. */
  data: z.json().exactOptional(),
});

/** What a reviewer set Done in spite of, each with the reason in Markdown. What the tool said is still among the results. */
const overridden = z.array(z.object({ validation: validationId, name: z.string(), reason: z.string() })).min(1);

/** A status that somebody set as a reviewer. */
export const review = z.object({
  id: eventId,
  /** The one it was about. Left out when nobody knows. */
  revision: mark.exactOptional(),
  status: z.enum(['done', 'needs changes']),
  /** Markdown. */
  note: z.string().exactOptional(),
  /** Whoever reviewed it. */
  who,
  /** Also known of a reviewer who isn't on the team. */
  userType,
  at: moment,
  evidence: z.array(file),
  overridden: overridden.exactOptional(),
});

export const event = z.object({
  id: z.string(),
  at: moment,
  /** Left out when nobody knows. */
  who: who.exactOptional(),
  record: recordId,
  says: z.string(),
  /** The value that a property of the record got, which ends what it says. */
  set: z.object({ property: propertyId, value }).exactOptional(),
  /** Where the record, or the step it is about, stood then. */
  status: choiceId.exactOptional(),
  workflowProgress: workflowId.exactOptional(),
  /** Markdown. */
  text: z.string().exactOptional(),
  files: z.array(file).exactOptional(),
  /** What it says was changed since. */
  edited: z.literal(true).exactOptional(),
  /** The files somebody made for a step of an asset with this, as they were called then. */
  made: z.object({ step: stepId, files: z.array(path) }).exactOptional(),
  /** What the reviewer saw. */
  results: z.array(result).exactOptional(),
  overridden: overridden.exactOptional(),
  /** Whoever wrote it has taken it back. */
  deleted: z.literal(true).exactOptional(),
  /** Of a comment or a reply outside the activity of its own record: what an answer to it is about. */
  thread: z
    .object({
      comment: commentId,
      /** The one that this event is: that comment, or a reply to it. */
      own: commentId,
      resolved: z.boolean(),
      deleted: z.literal(true).exactOptional(),
      /** The event of the comment itself. */
      first: z.string(),
      /** The one with the last words in it. */
      newest: z.string(),
    })
    .exactOptional(),
  /** Of a comment or a reply outside the activity of its own record. */
  question: question.exactOptional(),
  reactions: z.array(reaction).exactOptional(),
  /**
   * In the activity of one record a comment is one event with its replies. Anywhere else every reply is one too, and only
   * one that asks a question also has its whole thread here.
   */
  comment: comment.exactOptional(),
});

export type Who = z.infer<typeof who>;
export type Spot = z.infer<typeof spot>;
export type Question = z.infer<typeof question>;
export type Reaction = z.infer<typeof reaction>;
export type Reply = z.infer<typeof reply>;
export type Comment = z.infer<typeof comment>;
export type Result = z.infer<typeof result>;
export type Overridden = z.infer<typeof overridden>;
export type Review = z.infer<typeof review>;
export type Event = z.infer<typeof event>;
