import { z } from 'zod';
import { call, inProject, record, version } from './call.ts';
import { result, review, who } from './shapes/activity.ts';
import { file } from './shapes/files.ts';
import { choiceId, mark, moment, path, propertyId, stepId, toolId, validationId, workflowId } from './shapes/ids.ts';
import { names, row, stage } from './shapes/records.ts';

/** A validation that applies to a step. */
const validation = z.object({
  id: validationId,
  name: z.string(),
  proves: z.string(),
  required: z.boolean(),
  /** A result counts only with a saved file. */
  evidence: z.boolean(),
  /** The worst of its results. None while nothing found is about the files as they are. */
  outcome: z.enum(['pass', 'fail', 'open']).exactOptional(),
  results: z.array(result),
});

/** A tool that fits a step. */
const tool = z.object({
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
  /** Whoever handed them in. */
  maker: who.exactOptional(),
  /** Those that fit it, in order. */
  tools: z.array(tool),
  validations: z.array(validation),
  review: review.exactOptional(),
  /** Whether the review and the results are about the files as they are. */
  current: z.boolean(),
  /** While it has no review: the last one of earlier files, with the results its reviewer saw. */
  earlier: z.object({ review, results: z.array(result) }).exactOptional(),
  /** The validations somebody has to look at again. */
  reopened: z.array(validationId),
  data: z.json().exactOptional(),
});

const asset = z.object({
  /** Only while it is canceled. */
  canceled: z.object({ who, at: moment, why: z.string() }).exactOptional(),
  /** The furthest stage with something to see. */
  opens: choiceId.exactOptional(),
  stages: z.array(
    stage.extend({
      /** Something has been made for it. */
      started: z.boolean(),
      /** The tag groups it needs a tag of before it can be approved, each with the tags that fit the asset. */
      unchosen: z.array(z.object({ group: propertyId, tags: z.array(choiceId).min(1) })).exactOptional(),
    }),
  ),
  parts: z.array(z.object({ id: z.string(), name: z.string(), parent: z.string().exactOptional() })),
  steps: z.array(step),
  data: z.json().exactOptional(),
});

export const show = call({
  kind: 'ask',
  help: 'Show all there is to know about a record',
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: record }),
  gives: z.object({
    version,
    row,
    /** Its whole description, in Markdown. */
    about: z.string().exactOptional(),
    /** Where it is saved. Left out for what an extension brings. */
    path: path.exactOptional(),
    /** Its lists, such as Work and Activity, in order. `find` has what is in them. One with nothing in it isn't there. */
    sections: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        count: z.number(),
        /** What it names that the project doesn't have. */
        lost: z.array(z.string()).exactOptional(),
      }),
    ),
    problems: z.array(z.string()),
    files: z.array(file).exactOptional(),
    /** Only of an asset whose steps are known. */
    asset: asset.exactOptional(),
    names,
  }),
});
