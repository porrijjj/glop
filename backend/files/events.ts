/**
 * What can happen to a task or an asset. Each event is a file of its own that nobody ever changes, so it leaves out what it
 * has nothing to say about.
 */
import { z } from 'zod';
import {
  address,
  anything,
  evidence,
  file,
  hash,
  id,
  kept,
  link,
  path,
  somebody,
  step,
  text,
  who,
  word,
} from './pieces.ts';

const event = <What extends string, Shape extends z.ZodRawShape>(what: What, shape: Shape) =>
  z.strictObject({ what: z.literal(what), who: who.exactOptional(), ...shape });

/** An event that somebody has to answer for. */
const signed = <What extends string, Shape extends z.ZodRawShape>(what: What, shape: Shape) =>
  z.strictObject({ what: z.literal(what), who, ...shape });

const commented = event('commented', {
  text: text.exactOptional(),
  files: z
    .array(z.union([link, file]))
    .readonly()
    .exactOptional(),
  /**
   * The file of an asset it is about, exactly as it was. Only the type of the file knows what a spot in it says, so any is
   * valid here.
   */
  file: z
    .strictObject({ step, path: z.union([address, path]), sha256: hash, spot: anything.exactOptional() })
    .exactOptional(),
  /** The comment it answers, which answers none itself. */
  answers: id.exactOptional(),
  /** Resolves the comment it answers, or reopens it. */
  resolved: z.boolean().exactOptional(),
})
  .refine((one) => (one.text ?? one.files ?? one.resolved) !== undefined, { error: 'this says nothing' })
  .refine((one) => one.resolved === undefined || one.answers !== undefined, {
    error: 'only an answer resolves a comment or reopens it',
  })
  .refine((one) => one.file === undefined || one.answers === undefined, {
    error: 'an answer is about what the comment it answers is about',
  });

export const taskEvent = z.discriminatedUnion('what', [
  event('created', { to: word }),
  event('moved', { to: word }),
  event('assigned', { to: somebody.nullable() }),
  commented,
]);

/**
 * What this took the place of when somebody wrote it, which is one, or several to bring together what two branches did.
 * Nothing when it is the first.
 */
const follows = z.array(id).min(1).readonly().exactOptional();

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

export const assetEvent = z.discriminatedUnion('what', [
  event('created', {}),
  signed('canceled', { why: text }),
  event('restored', {}),
  /** The files someone is still changing. They take the place of those named before. */
  event('live', { step, follows, files: z.array(file).readonly() }),
  /** The files of a step, in place of all it had. */
  signed('handed in', {
    step,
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
    file: z.union([address, path]).exactOptional(),
    where: text.exactOptional(),
    evidence: z.array(evidence).min(1).readonly().exactOptional(),
  }),
  signed('reviewed', {
    ...judged,
    verdict: z.enum(['approved', 'needs changes']),
    /** Counts only for someone who isn't on the team. */
    type: z.enum(['person', 'agent']),
    /** The results the reviewer saw. Any other isn't covered. */
    results: z.array(id),
    evidence: z.array(kept).min(1).readonly().exactOptional(),
  }),
  commented,
]);

export type TaskEvent = z.infer<typeof taskEvent>;
export type AssetEvent = z.infer<typeof assetEvent>;
