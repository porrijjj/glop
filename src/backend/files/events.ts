/**
 * What can happen to any work. Each event is a file of its own that nobody ever changes, so it leaves out what it
 * has nothing to say about. `formats.ts` says what the number is.
 */
import { z } from 'zod';
import type { Reaction } from '#backend/rules/reactions.ts';
import { STATUSES } from '#backend/rules/progress.ts';
import { saved } from './json.ts';
import {
  about,
  anyStep,
  anything,
  evidence,
  file,
  hash,
  anyWord,
  id,
  kept,
  shownFile,
  shownKept,
  link,
  moment,
  place,
  somebody,
  step,
  text,
  toolOfProject,
  validationNamed,
  valueOfRecord,
  valueThen,
  version,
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
  file: z.strictObject({ step, path: place, sha256: hash, spot: anything.exactOptional() }).exactOptional(),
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
/** Work without stages has a copy of its own of each file somebody shows. */
const commentByHand = comment(event('commented', { ...said, files: listing(shownFile) }));
/**
 * One that lies in the folder of the record stays there, and its fingerprint says what somebody showed. Of any other the
 * comment has a copy of its own, as on work without stages, and that one has none.
 */
const commentOnStaged = comment(event('commented', { ...said, files: listing(z.union([shownKept, shownFile])) }));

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

/** What can happen to work that somebody moves by hand. */
export const byHandEvent = saved(
  3,
  z.discriminatedUnion('what', [
    event('created', { to: word }),
    /** With what they had to say about it. */
    event('moved', { to: word, note: text.exactOptional() }),
    /** Who has the next move on it, or that nobody is named any more. */
    event('assigned', { to: somebody.nullable() }),
    commentByHand,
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
 * The files that somebody looked at, as one fingerprint for a step and one for each that it is built on and that had some. So
 * it is the same for the same files, whatever they are called and whoever attached them.
 */
const looked = { files: hash, earlier: z.record(anyStep, hash).exactOptional() };

/** It is only about the files of its own step, as the extension said then. Without it, it is about all of them. */
const looksAt = z.literal('step').exactOptional();

/** What a status was given for. */
const given = z.strictObject({
  ...looked,
  /** What the record said for each property that the rules asked about, or `null` for nothing. Only Done has it. */
  values: z.record(anyWord, valueThen).exactOptional(),
});

/** What the rules asked for when somebody set Done. They can be others later, and then only this says whether it was right. */
const required = z.strictObject({
  /** Whether its stage needed a review. */
  review: z.boolean(),
  /** Every one that was required. */
  validations: z.array(validationNamed).readonly(),
  /** The choices of each property that made a difference to them, or `null` when any did. */
  properties: z.record(anyWord, z.array(z.string()).readonly().nullable()),
  /** The stages that came after its own. Other rules can put one of them before it, and then none of its steps is new. */
  later: z.array(word).readonly(),
  /** All stages that its extension had, since other work can be finished by this. A type can get one only after that. */
  known_stages: z.array(word).readonly().exactOptional(),
  /** The earlier steps that mattered, when every validation was only about the files of its own step. Without it all did. */
  steps: z.array(anyStep).readonly().exactOptional(),
});

/** Main files, and those that support them. */
const files = <File extends z.ZodType>(one: File) => ({
  files: z
    .array(z.union([link, one]))
    .min(1)
    .readonly()
    .exactOptional(),
  supporting: z.array(one).min(1).readonly().exactOptional(),
});

/** Those that somebody can only set for the files they looked at. */
const FOR_FILES: ReadonlySet<string> = new Set(['in review', 'needs changes', 'done']);

/** What can happen to work that goes through stages. */
export const stagedEvent = saved(
  5,
  z.discriminatedUnion('what', [
    event('created', {}),
    signed('canceled', { why: text }),
    event('resumed', {}),
    /** Who has the next move of a step, or that nobody is named for it any more. It counts until somebody sets a status. */
    event('assigned', { step, to: somebody.nullable() }),
    /**
     * Somebody added files to a step, or said something else about those it has. It keeps all others, besides those that are
     * taken away here. Somebody can still work on such a file, so no fingerprint stands with it.
     */
    signed('attached', {
      step,
      ...files(file),
      removed: z.array(about).min(1).readonly().exactOptional(),
      /** What was in each of these at that moment, by its path. It only says who made that, wherever it lies later. */
      contents: z.record(place, hash).exactOptional(),
    }).refine((one) => (one.files ?? one.supporting ?? one.removed) !== undefined, {
      error: 'attached must include files, supporting or removed',
    }),
    /** Somebody set the status of a step. */
    event('moved', {
      step,
      to: z.enum(STATUSES),
      note: text.exactOptional(),
      given: given.exactOptional(),
      /** The files as they were then. Only In review has them, and Done of a stage without a review. */
      ...files(kept),
      required: required.exactOptional(),
      /** What a reviewer was then. None when the stage needed no review. */
      user_type: z.enum(['person', 'agent']).exactOptional(),
      /** The results that the reviewer saw. */
      results: z.array(id).readonly().exactOptional(),
      /** The validations that this Done needed no pass for although a tool decides them, each with the reason of the reviewer. */
      overridden: z.record(validationNamed, text).exactOptional(),
      /** Every Needs changes of this step that whoever reviewed it to Done knew of, without those that an earlier Done has. */
      needed_changes: z.array(id).readonly().exactOptional(),
      evidence: z.array(kept).min(1).readonly().exactOptional(),
      /** All stages of the record when this finished it, since its type can get others. None while anything was still open. */
      stages: z.array(word).min(1).readonly().exactOptional(),
      /** What the files of all other steps were then, besides those in `given`. Only with `stages`. */
      others: z.record(step, hash).exactOptional(),
      data: anything.exactOptional(),
    }).refine((one) => one.given !== undefined || !FOR_FILES.has(one.to), {
      error: 'this status must include what it was given for',
    }),
    /** What somebody found out about the files of a step. */
    event('validated', {
      step,
      about: z.strictObject(looked),
      looks_at: looksAt,
      validation: validationNamed,
      outcome: z.enum(['pass', 'fail', 'open']),
      finding: text,
      file: about.exactOptional(),
      /** What was in that file, which finds it when it is called something else. */
      sha256: hash.exactOptional(),
      where: text.exactOptional(),
      evidence: z.array(evidence).min(1).readonly().exactOptional(),
      /**
       * The tool that decided it, and the version of its extension, which a project has none of. Only Glopper says that, after it ran the tool itself. All
       * that it said at once has the same run, and takes the place of what it said before.
       */
      tool: z
        .union([z.strictObject({ id: anyWord, version, run: id }), z.strictObject({ id: toolOfProject, run: id })])
        .exactOptional(),
      data: anything.exactOptional(),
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
export type SavedByHandEvent = z.infer<typeof byHandEvent.says>;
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
export type ByHandEvent = Known<SavedByHandEvent>;
export type StagedEvent = Known<SavedStagedEvent>;
