import { z } from 'zod';
import { result, review, who } from './activity.ts';
import { file } from './files.ts';
import { choiceId, mark, moment, propertyId, stepId, toolId, validationId, workflowId } from './ids.ts';
import { stage } from './records.ts';

/** What somebody has to find out about an asset. */
export const validation = z.object({
  id: validationId,
  name: z.string(),
  proves: z.string(),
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

/** Something to make an asset with. */
export const tool = z.object({
  id: toolId,
  name: z.string(),
  /** When to use it. */
  use: z.string(),
  /** What to write after its ID. */
  args: z.string().exactOptional(),
});

const step = z.object({
  id: stepId,
  stage: choiceId,
  part: z.string().exactOptional(),
  workflow: workflowId,
  /** The steps that have to be done first. */
  waiting: z.array(stepId),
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
  /** The fingerprint of its files as they are, also while it waits. A result and a review name it. None without files. */
  revision: mark.exactOptional(),
  /** Whoever handed them in, or works on the first ones. */
  maker: who.exactOptional(),
  /** Those that fit it, in order. */
  tools: z.array(tool),
  validations: z.array(applied),
  review: review.exactOptional(),
  /** Whether the review and the results are about the files as they are. */
  current: z.boolean(),
  /** While it has no review: the last one of earlier files, with the results its reviewer saw. */
  earlier: z.object({ review, results: z.array(result) }).exactOptional(),
  /** The validations somebody has to look at again. */
  reopened: z.array(validationId),
  data: z.json().exactOptional(),
});

/** Everything about an asset that isn't about every record. */
export const asset = z.object({
  /** Only while it is canceled. */
  canceled: z.object({ who, at: moment, why: z.string() }).exactOptional(),
  /** The furthest stage with something to see. */
  opens: choiceId.exactOptional(),
  stages: z.array(
    stage.extend({
      /** Something has been made for it. */
      started: z.boolean(),
      /** It holds more than one main file. Left out when it holds only one. */
      several: z.literal(true).exactOptional(),
      /** The tag groups it needs a tag of before it can be approved, each with the tags that fit the asset. */
      unchosen: z.array(z.object({ group: propertyId, tags: z.array(choiceId).min(1) })).exactOptional(),
    }),
  ),
  parts: z.array(z.object({ id: z.string(), name: z.string(), parent: z.string().exactOptional() })),
  steps: z.array(step),
  data: z.json().exactOptional(),
});
