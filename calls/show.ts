import { z } from 'zod';
import { call, inProject, record, version } from './call.ts';
import { result, review } from './shapes/activity.ts';
import { file } from './shapes/files.ts';
import { choiceId, path, propertyId, stepId, validationId, workflowId } from './shapes/ids.ts';
import { names, row, stage } from './shapes/records.ts';

/** A validation that applies to a step. */
const validation = z.object({
  id: validationId,
  name: z.string(),
  proves: z.string(),
  required: z.boolean(),
  /** The worst of its results. None while nothing found is about the files as they are. */
  outcome: z.enum(['pass', 'fail', 'open']).exactOptional(),
  results: z.array(result),
});

const step = z.object({
  id: stepId,
  stage: choiceId,
  part: z.string().exactOptional(),
  workflow: workflowId,
  /** The steps that have to be done first. */
  waiting: z.array(stepId),
  note: z.string().exactOptional(),
  /** It came with the fork. */
  inherited: z.boolean(),
  live: z.array(file),
  files: z.array(file),
  attachments: z.array(file),
  validations: z.array(validation),
  review: review.exactOptional(),
  /** Whether what its report says is about the files as they are. */
  current: z.boolean(),
  /** The validations somebody has to look at again. */
  reopened: z.array(validationId),
  data: z.json().exactOptional(),
});

const asset = z.object({
  /** The furthest stage with something to see. */
  opens: choiceId.exactOptional(),
  stages: z.array(
    stage.extend({
      /** Something has been made for it. */
      started: z.boolean(),
      /** The tag groups it needs a tag of before it can be approved. */
      unchosen: z.array(propertyId).exactOptional(),
    }),
  ),
  parts: z.array(z.object({ id: z.string(), name: z.string(), parent: z.string().exactOptional() })),
  steps: z.array(step),
  data: z.json().exactOptional(),
});

export const show = call({
  kind: 'ask',
  help: 'Show all there is to know about a record',
  takes: z.strictObject({ ...inProject, name: record }),
  gives: z.object({
    version,
    row,
    /** Its whole description, in Markdown. */
    about: z.string().exactOptional(),
    /** Where it is saved. */
    path,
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
