/**
 * What can happen to a task or an asset. Each event is a file of its own that nobody ever changes, so it leaves out what it
 * has nothing to say about.
 */
import { z } from 'zod';
import { address, anything, evidence, file, hash, id, kept, link, path, step, text, who, word } from './pieces.ts';

const seconds = z.number().min(0);
const share = z.number().min(0).max(1);
const point = z.tuple([z.number(), z.number(), z.number()]).readonly();
const spot = z
  .strictObject({
    time: seconds.exactOptional(),
    until: seconds.exactOptional(),
    box: z.tuple([share, share, share, share]).readonly().exactOptional(),
    position: point.exactOptional(),
    object: text.exactOptional(),
    clip: text.exactOptional(),
    camera: z.strictObject({ position: point, target: point }).exactOptional(),
  })
  .refine((one) => (one.time ?? one.box ?? one.position) !== undefined, { error: 'this points nowhere' })
  .refine((one) => one.time !== undefined || (one.until ?? one.clip) === undefined, {
    error: 'until and clip need a time',
  })
  .refine((one) => one.position !== undefined || (one.object ?? one.camera) === undefined, {
    error: 'object and camera need a position',
  });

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
  /** The file of an asset it is about, exactly as it was. */
  about: z.strictObject({ step, path: text, sha256: hash, spot: spot.exactOptional() }).exactOptional(),
  /** The comment it answers, which answers none itself. */
  answers: id.exactOptional(),
  /** Resolves the comment it answers, or reopens it. */
  resolved: z.boolean().exactOptional(),
})
  .refine((one) => (one.text ?? one.files ?? one.resolved) !== undefined, { error: 'this says nothing' })
  .refine((one) => one.resolved === undefined || one.answers !== undefined, {
    error: 'only an answer resolves a comment or reopens it',
  })
  .refine((one) => one.about === undefined || one.answers === undefined, {
    error: 'an answer is about what the comment it answers is about',
  });

export const taskEvent = z.discriminatedUnion('what', [
  event('created', { to: word }),
  event('moved', { to: word }),
  event('assigned', { to: id.nullable() }),
  commented,
]);

/** A result and a review name the hand-in they are about, so one that arrives late never counts for newer files. */
const judged = { step, hand_in: id, revision: hash, finding: text, data: anything.exactOptional() };

export const assetEvent = z.discriminatedUnion('what', [
  event('created', {}),
  signed('canceled', { why: text }),
  event('restored', {}),
  /** The files someone is still changing, and links to what they work on elsewhere. They take the place of those named before. */
  event('live', { step, files: z.array(z.union([link, file])).readonly() }),
  /** The files of a step, in place of all it had. */
  signed('handed in', {
    step,
    files: z
      .array(z.union([link, kept]))
      .min(1)
      .readonly(),
    attachments: z.array(kept).readonly().exactOptional(),
    note: text.exactOptional(),
  }),
  event('validated', {
    ...judged,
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
    kind: z.enum(['person', 'agent']),
    /** The validations whose results the reviewer saw. */
    validations: z.array(word),
    evidence: z.array(kept).min(1).readonly().exactOptional(),
  }),
  commented,
]);

export type TaskEvent = z.infer<typeof taskEvent>;
export type AssetEvent = z.infer<typeof assetEvent>;
