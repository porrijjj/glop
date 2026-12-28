/**
 * What can happen to any work. Each event is a file of its own that nobody ever changes, so it leaves out what it
 * has nothing to say about. `formats.ts` says what the number is.
 */
import { z } from 'zod';
import type { Reaction } from '#backend/rules/reactions.ts';
import { MOVES } from '#backend/rules/shapes.ts';
import { saved } from './json.ts';
import {
  about,
  anything,
  evidence,
  file,
  hash,
  anyWord,
  id,
  kept,
  link,
  moment,
  path,
  somebody,
  step,
  text,
  valueOfRecord,
  who,
  word,
} from './pieces.ts';

/** Without it, an event happened when its name says. */
const later = { happened_at: moment.exactOptional() };

const event = <What extends string, Shape extends z.ZodRawShape>(what: What, shape: Shape) =>
  z.strictObject({ what: z.literal(what), ...later, who: who.exactOptional(), ...shape });

/** An event that somebody has to answer for. */
const signed = <What extends string, Shape extends z.ZodRawShape>(what: What, shape: Shape) =>
  z.strictObject({ what: z.literal(what), ...later, who, ...shape });

const said = {
  text: text.exactOptional(),
  /**
   * The file of a record it is about, exactly as it was. Only the type of the file knows what a spot in it says, so any is
   * valid here.
   */
  file: z.strictObject({ step, path, sha256: hash, spot: anything.exactOptional() }).exactOptional(),
  /** The comment it answers, which answers none itself. */
  answers: id.exactOptional(),
  /** Resolves the comment it answers, or reopens it. */
  resolved: z.boolean().exactOptional(),
  /** Asks these users to choose one of its options, or Other. */
  question: z
    .strictObject({
      options: z.array(text).min(1).readonly(),
      for: z.array(id).min(1).readonly(),
    })
    .exactOptional(),
};
interface Said {
  readonly [field: string]: unknown;
}
const comment = <Format extends z.ZodType<Said>>(format: Format) =>
  format
    .refine((one) => (one['text'] ?? one['files'] ?? one['resolved']) !== undefined, {
      error: 'comment must include text, files, or a resolved status',
    })
    .refine((one) => one['resolved'] === undefined || one['answers'] !== undefined, {
      error: 'only a reply can resolve or reopen a comment',
    })
    .refine((one) => one['file'] === undefined || one['answers'] === undefined, {
      error: 'a reply cannot set its own file target',
    });
const listing = <Shown extends z.ZodType>(shown: Shown) =>
  z
    .array(z.union([link, shown]))
    .readonly()
    .exactOptional();
/** A task has a copy of its own of each file somebody shows. */
const commentOnTask = comment(event('commented', { ...said, files: listing(file) }));
/**
 * One that lies in the folder of the record stays there, and its fingerprint says what somebody showed. Of any other the
 * comment has a copy of its own, as on a task, and that one has none.
 */
const commentOnStaged = comment(event('commented', { ...said, files: listing(z.union([kept, file])) }));

/** Whoever wrote a comment has written it anew. The files it shows stay, and only with some can it be without words. */
const commentEdited = signed('comment edited', { comment: id, text: text.exactOptional() });
/** Whoever wrote a comment has taken it back. Its words stay only in the event that made it. */
const commentDeleted = signed('comment deleted', { comment: id });

/**
 * Somebody chose an option of the question in a comment. Only the last one they chose counts. None is Other, and what
 * they mean is in a reply.
 */
const answered = signed('answered', { comment: id, option: text.nullable() });
/** Somebody has taken back what they chose. */
const answerDeleted = signed('answer deleted', { comment: id });
/** Whoever asked has acted on the answers, or needs none any more. */
const questionClosed = signed('question closed', { comment: id });

/**
 * Somebody chose an emoji for a comment. Any text is valid here, since a newer Glopper can know more of them. Each user has
 * each only once.
 */
const reacted = signed('reacted', { comment: id, emoji: text });
/** They have taken it back. */
const reactionDeleted = signed('reaction deleted', { comment: id, emoji: text });

/** What the record has for a property from then on. Nothing takes away what it had. */
const set = event('set', { property: anyWord, value: valueOfRecord });

/** The record stays with everything that happened to it, and nobody sees it any more. */
const deleted = event('deleted', {});

/** Every event has the same, whatever type of work it happened to. */
const EVENT = 3;

/** What can happen to work that somebody moves by hand. */
export const taskEvent = saved(
  EVENT,
  z.discriminatedUnion('what', [
    event('created', { to: word }),
    /** With what they had to say about it. */
    event('moved', { to: word, note: text.exactOptional() }),
    /** Who works on it, or nobody any more. */
    event('assigned', { to: somebody.nullable() }),
    commentOnTask,
    commentEdited,
    commentDeleted,
    answered,
    answerDeleted,
    questionClosed,
    reacted,
    reactionDeleted,
    set,
    deleted,
  ]),
);

/**
 * What this took the place of when somebody wrote it, which is one, or several to bring together what two branches did.
 * Nothing when it is the first.
 */
const follows = z.array(id).min(1).readonly().exactOptional();

/**
 * The revision a step had then, as the answer of the command gave it. Nothing can work it out later, since plans and other
 * steps go on. None when nobody knows it, such as in a project from an older version.
 */
const named = { revision: hash.exactOptional() };

/**
 * A result and a review name the hand-in they are about, and that of every step it was built on then. So one that arrives
 * late never counts for newer files. Whether two hand-ins are the same is worked out from what they hold.
 */
const judged = {
  step,
  hand_in: id,
  built_on: z.record(step, id).exactOptional(),
  finding: text,
  data: anything.exactOptional(),
};

/**
 * What the rules went by when somebody approved a step or moved it to done, since they can change later. In an older event
 * nobody knows it.
 */
const judgedBy = {
  judged_by: z
    .strictObject({
      /** What the record said for the properties that they can ask about. None when that was nothing. */
      properties: z.record(anyWord, valueOfRecord.unwrap()).exactOptional(),
      /** The stages it had when this finished the whole record. None while anything else was still open. */
      stages: z.array(word).min(1).readonly().exactOptional(),
    })
    .exactOptional(),
};

/** What can happen to work that goes through stages. */
export const stagedEvent = saved(
  EVENT,
  z.discriminatedUnion('what', [
    event('created', {}),
    signed('canceled', { why: text }),
    event('resumed', {}),
    /** Who works on a step, or nobody any more. Whoever hands in its files is their maker. */
    event('assigned', { step, to: somebody.nullable() }),
    /**
     * Somebody moved a step of a stage without approval by hand, with the files of this hand-in. None while it had no files.
     * Done also says what it was built on, as a review does.
     */
    event('moved', {
      step,
      to: z.enum(MOVES),
      note: text.exactOptional(),
      hand_in: id.exactOptional(),
      built_on: judged.built_on,
      ...judgedBy,
    }),
    /** The files someone is still changing. They take the place of those named before. */
    event('live', { step, follows, files: z.array(z.union([link, file])).readonly() }),
    /** The files of a step, in place of all it had. */
    signed('handed in', {
      step,
      ...named,
      follows,
      files: z
        .array(z.union([link, kept]))
        .min(1)
        .readonly(),
      attachments: z.array(kept).readonly().exactOptional(),
      note: text.exactOptional(),
    }),
    event('validated', {
      ...judged,
      follows,
      validation: word,
      outcome: z.enum(['pass', 'fail', 'open']),
      file: about.exactOptional(),
      where: text.exactOptional(),
      evidence: z.array(evidence).min(1).readonly().exactOptional(),
    }),
    signed('reviewed', {
      ...judged,
      ...named,
      /** The reviews it takes the place of. */
      follows,
      verdict: z.enum(['approved', 'needs changes']),
      /** What the reviewer was then. */
      user_type: z.enum(['person', 'agent']),
      /** The results it is about. An approval leaves out those that an earlier one for the same files covers already. */
      results: z.array(id),
      evidence: z.array(kept).min(1).readonly().exactOptional(),
      ...judgedBy,
    }),
    commentOnStaged,
    commentEdited,
    commentDeleted,
    answered,
    answerDeleted,
    questionClosed,
    reacted,
    reactionDeleted,
    set,
    deleted,
  ]),
);

/** The way they are saved. */
export type SavedTaskEvent = z.infer<typeof taskEvent.says>;
export type SavedStagedEvent = z.infer<typeof stagedEvent.says>;

/** What became of a comment since. A deleted one has no words, no files and no question any more. */
interface Since {
  readonly edited?: true;
  readonly deleted?: true;
  /** Of its question. */
  readonly closed?: true;
  /** What anybody chose for it, in the order it was first chosen. */
  readonly reactions?: readonly Reaction[];
}
/** What only changes something said before. */
export type OfComment =
  | 'comment edited'
  | 'comment deleted'
  | 'answer deleted'
  | 'question closed'
  | 'reacted'
  | 'reaction deleted';
/**
 * As it is known once everything is read, where each comment is as it is now, and of all that somebody chose for a question
 * only the answer they have now is left. `said.ts` works that out.
 */
type Known<Event extends { what: string }> =
  | Exclude<Event, { what: 'commented' | OfComment }>
  | (Extract<Event, { what: 'commented' }> & Since);
export type TaskEvent = Known<SavedTaskEvent>;
export type StagedEvent = Known<SavedStagedEvent>;
