import { z } from 'zod';
import { result, review, who } from './activity.ts';
import { file, since } from './files.ts';
import { choiceId, eventId, mark, moment, propertyId, stepId, toolId, validationId, workflowId } from './ids.ts';
import { stage } from './records.ts';

/** What somebody has to find out about work with stages. */
export const validation = z.object({
  id: validationId,
  name: z.string(),
  proves: z.string(),
  /** What decides it: one tool, somebody after tools have measured, or somebody alone. */
  method: z.enum(['automatic', 'assisted', 'manual']),
  /** The tools for that. Those of a manual one only help. */
  tools: z.array(z.object({ id: toolId, name: z.string() })),
  required: z.boolean(),
  /** A result counts only with a saved file. */
  evidence: z.boolean(),
});

/** One that applies to a step. */
const applied = validation.extend({
  /** The worst of its results. None while nothing found is about the files as they are. */
  outcome: z.enum(['pass', 'fail', 'open']).exactOptional(),
  results: z.array(result),
});

/** Something to make files with. */
export const tool = z.object({
  id: toolId,
  name: z.string(),
  /** When to use it. */
  use: z.string(),
  /** What to write after its ID. */
  args: z.string().exactOptional(),
});

/**
 * Why there is no file: it waits for other steps, only parts have some, something has to be chosen first, or nobody has handed
 * in anything.
 */
export const empty = z.enum(['waiting', 'in parts', 'needs a choice', 'nothing']);

const step = z.object({
  id: stepId,
  stage: choiceId,
  part: z.string().exactOptional(),
  workflowProgress: workflowId,
  /** The approved steps whose approvals matter to it: of the stages before, about its part, what that is inside and what is inside it. */
  before: z.array(stepId),
  /** The steps that have to be done first. */
  waiting: z.array(stepId),
  /**
   * The steps whose files changed since somebody last said something about it, so that no longer counts: itself, or those it
   * is built on.
   */
  newer: z.array(stepId),
  /** The plan builds it on other steps since then, which ends what was said just the same. */
  replanned: z.boolean(),
  /** That was after somebody moved it to done, and not after a report. */
  sinceMove: z.literal(true).exactOptional(),
  /** Something can be done on it now. */
  open: z.boolean(),
  /** What it still needs, one sentence each, also while it waits. */
  needs: z.array(z.string()),
  note: z.string().exactOptional(),
  /** It came with the fork. */
  inherited: z.boolean(),
  live: z.array(file),
  files: z.array(file),
  attachments: z.array(file),
  /** Left out when it has a file. */
  empty: empty.exactOptional(),
  /** The fingerprint of its files as they are, also while it waits. A result and a review name it. None without files. */
  revision: mark.exactOptional(),
  /** Whoever handed them in, or works on the first ones. */
  maker: who.exactOptional(),
  /** Whoever works on it now: the last one who got it, named live files or handed in. */
  assignee: who.exactOptional(),
  /** Those that fit it, in order. */
  tools: z.array(tool),
  validations: z.array(applied),
  review: review.exactOptional(),
  /** What the review found about the files as they are, in the same words as a validation. None while there is no such review. */
  outcome: z.enum(['pass', 'fail']).exactOptional(),
  /**
   * Every other review it had, the newest first, each with the results its reviewer saw and the ID of the hand-in it is about.
   * Without that, the hand-in is missing.
   */
  earlier: z.array(z.object({ handIn: eventId.exactOptional(), review, results: z.array(result) })),
  /**
   * Why it is open again after its approval: these required validations have no result, or once all have one, a new result
   * that nobody has reviewed yet.
   */
  reopened: z
    .object({ why: z.enum(['no result', 'not seen']), validations: z.array(validationId).min(1) })
    .exactOptional(),
  data: z.json().exactOptional(),
});

/** A file by its name alone, and what became of it since. */
const named = file.pick({ path: true }).extend({ state: since.exactOptional() });

/** What was handed in for a step before the files it has now. */
export const handIn = z.object({
  id: eventId,
  at: moment,
  who,
  /** The one it had when somebody handed it in. Left out when nobody ever saw it as the files of its step. */
  revision: mark.exactOptional(),
  note: z.string().exactOptional(),
  files: z.array(named),
  attachments: z.array(named),
});

/** What work with stages goes through, and how far it is. */
export const workflow = z.object({
  /** Only while it is canceled. */
  canceled: z.object({ who, at: moment, why: z.string() }).exactOptional(),
  /** The furthest stage with something to see. */
  opens: choiceId.exactOptional(),
  stages: z.array(
    stage.extend({
      /** What it is for, and when it is done. Left out when its extension no longer has it. */
      goal: z.string().exactOptional(),
      done: z.string().exactOptional(),
      /** Something has been made for it. */
      started: z.boolean(),
      /** Something is said about it besides its files: a note, something to choose or a validation. */
      reviewable: z.boolean(),
      /** Why the whole has no file here. Left out when it has one. */
      empty: empty.exactOptional(),
      /** Nobody approves it, so somebody moves its steps by hand. Left out for any other. */
      byHand: z.literal(true).exactOptional(),
      /** It holds more than one main file. Left out when it holds only one. */
      several: z.literal(true).exactOptional(),
      /** The properties it needs a value for before it can be approved, each with the choices that the record has. */
      unchosen: z.array(z.object({ property: propertyId, choices: z.array(choiceId).min(1) })).exactOptional(),
    }),
  ),
  parts: z.array(z.object({ id: z.string(), name: z.string(), parent: z.string().exactOptional() })),
  steps: z.array(step),
  data: z.json().exactOptional(),
});
