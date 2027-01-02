import { z } from 'zod';
import { result, review, who } from './activity.ts';
import { file, since } from './files.ts';
import {
  choiceId,
  earlierStepId,
  eventId,
  mark,
  moment,
  propertyId,
  recordId,
  stepId,
  toolId,
  validationId,
  workflowId,
} from './ids.ts';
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
  /** Whether Glopper gets the answer from its tool. Otherwise somebody says what it is. */
  runs: z.literal(true).exactOptional(),
  required: z.boolean(),
  /** A result counts only with a saved file. */
  evidence: z.boolean(),
});

/** One that applies to a step. */
const applied = validation.extend({
  /** The worst of its results. None while nothing found is about the files as they are. */
  outcome: z.enum(['pass', 'fail', 'open']).exactOptional(),
  /** Why the reviewer set Done in spite of that, in Markdown. Only while it counts, and `outcome` stays what the tool said. */
  overridden: z.string().exactOptional(),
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
 * Why there is no file: it waits for other steps, only parts have some, something has to be chosen first, or nobody has
 * attached anything.
 */
export const empty = z.enum(['waiting', 'in parts', 'needs a choice', 'nothing']);

/** A review with the results its reviewer saw. */
const judged = z.object({ review, results: z.array(result) });

/** What was found about one revision of a step: the results that no reviewer of it knew of, and its reviews, the newest first. */
export const foundAbout = z.object({ results: z.array(result), reviews: z.array(judged) });

/** Which files of a step are others than they were. Empty when none are, and when nobody can say which. One that is gone is a problem of its record instead. */
const changed = z.array(file.pick({ path: true }).extend({ became: z.enum(['changed', 'attached', 'detached']) }));

const step = z.object({
  id: stepId,
  stage: choiceId,
  part: z.string().exactOptional(),
  workflowProgress: workflowId,
  /** The done steps whose reviews matter to it: of the stages before, about its part, what that is inside and what is inside it. */
  before: z.array(stepId),
  /** The steps that have to be done first. */
  waiting: z.array(earlierStepId),
  /** What is different since it was done. Only while it is Changed. */
  since: z
    .object({
      /** Its own files. */
      files: z.boolean(),
      changed,
      /** The earlier steps with other files, or that it is no longer or only now built on. */
      steps: z.array(earlierStepId),
      /** Those that changed too, but don't matter to it, since its validations only looked at its own files. */
      others: z.array(earlierStepId),
      /** The properties of the record with another value. */
      properties: z.array(propertyId),
      /** What its reviewer saw then and is no longer about what is there now. */
      results: z.array(result),
    })
    .exactOptional(),
  /**
   * What is different since it was last done, while its files are still those of then. Only a remark, since they can still
   * be right. Left out when nothing is, while it waits and while it is Changed, where `since` says it.
   */
  same: z.object({ steps: z.array(earlierStepId), properties: z.array(propertyId) }).exactOptional(),
  /** Only while it is In review and its files are no longer those that somebody set that for. */
  edited: z
    .object({
      changed,
      /** What was found about those. */
      results: z.array(result),
    })
    .exactOptional(),
  /**
   * Why the Done that somebody set for it doesn't count, so it is In review. Nobody can set one like that here, only Git or an
   * editor brings it in.
   */
  wrong: z.array(z.string()).min(1).exactOptional(),
  /** The files of the earlier steps it is built on that aren't on this computer, also those that Git LFS has yet to download. Left out while it waits. */
  notHere: z.array(z.string()).min(1).exactOptional(),
  /** Something can be done on it now. */
  open: z.boolean(),
  /** What it still needs, one sentence each, also while it waits. */
  needs: z.array(z.string()),
  /** What was said last with a status that is no review, in Markdown. */
  note: z.string().exactOptional(),
  files: z.array(file),
  supporting: z.array(file),
  /** The steps of other work whose files it uses. */
  uses: z
    .array(
      z.object({
        /** Its ID here. */
        step: earlierStepId,
        /** The ID of that work, and of the step in it. */
        record: recordId,
        at: stepId,
        /** What people call that step, such as "Refinement". */
        title: z.string(),
        /** The same with its work, such as "Refinement of Robot". */
        name: z.string(),
        /** It is the same stage, so its files stand for some of this step. Without that this one is only made from them. */
        same: z.literal(true).exactOptional(),
      }),
    )
    .min(1)
    .exactOptional(),
  /** All its files are those of others, so nobody makes or reviews anything here. */
  onlyUses: z.literal(true).exactOptional(),
  /** Left out when it has a file, its own or one of the same stage of other work. */
  empty: empty.exactOptional(),
  /** The fingerprint of its files as they are, also while it waits. A result and a review name it. None without files. */
  revision: mark.exactOptional(),
  /** Whoever attached the files it has. They can't review them, and neither can whoever set it to In review. */
  makers: z.array(who),
  /** Whoever has the next move, or was named for it ahead while it waits. Left out when somebody has to be named, and once nothing is left. */
  assignee: who.exactOptional(),
  /** Why somebody has to be named for the next move, and how. */
  unnamed: z.string().exactOptional(),
  /** Those that fit it, in order. */
  tools: z.array(tool),
  validations: z.array(applied),
  /** The last status that somebody set, when that was a review. */
  review: review.exactOptional(),
  /** What that reviewer saw and is no longer about what is there now. Only while it Needs changes, since `since` says it otherwise. */
  seen: z.array(result).min(1).exactOptional(),
  /** The same review in the words of a validation. None when it is no longer about what is there now. */
  outcome: z.enum(['pass', 'fail']).exactOptional(),
  /** Every other review it had, the newest first, each with the results its reviewer saw. */
  earlier: z.array(judged),
  data: z.json().exactOptional(),
});

/** A file by its name alone, and what became of it since. */
const named = file.pick({ path: true }).extend({ state: since.exactOptional() });

/** The files that a step had before those it has now, as they were when somebody set it to In review or Done. */
export const earlierFiles = z.object({
  id: eventId,
  at: moment,
  who: who.exactOptional(),
  revision: mark.exactOptional(),
  note: z.string().exactOptional(),
  files: z.array(named),
  supporting: z.array(named),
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
      /** What its main files can be, such as "Markdown or Text files". Left out when that is anything. */
      takes: z.string().exactOptional(),
      /** Something has been made for it. */
      started: z.boolean(),
      /** Something is said about it besides its files: a note, something to choose or a validation. */
      reviewable: z.boolean(),
      /** Why the whole has no file here. Left out when it has one. */
      empty: empty.exactOptional(),
      /** Anybody can set it to Done. Left out for one that needs a review. */
      unreviewed: z.literal(true).exactOptional(),
      /** It holds more than one main file. Left out when it holds only one. */
      several: z.literal(true).exactOptional(),
      /** The properties it needs a value for before it can be in review, each with the choices that the record has. */
      unchosen: z.array(z.object({ property: propertyId, choices: z.array(choiceId).min(1) })).exactOptional(),
    }),
  ),
  parts: z.array(z.object({ id: z.string(), name: z.string(), parent: z.string().exactOptional() })),
  steps: z.array(step),
  data: z.json().exactOptional(),
});
