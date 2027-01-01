/** Everything somebody can do with the parts of a record, and with the steps it goes through. */
import { z } from 'zod';
import { atStep, call, inProject, record, signed, version } from './call.ts';
import { workflow } from './shapes/workflow.ts';
import { allOf, stepId, words } from './shapes/ids.ts';
import { mismatches, names, row } from './shapes/records.ts';

const gives = z.object({
  version,
  row,
  /** Whether something was saved. Otherwise it was like this before. */
  isNew: z.boolean(),
  /** As it is afterwards. Left out while nobody can say where it stands. */
  workflow: workflow.exactOptional(),
  names,
  mismatches,
});
const ofPart = gives.extend({
  /** The ID of the part. */
  part: z.string(),
});
/** The steps that are no longer there. Their files and reviews stay saved, and count again once they are back. */
const kept = { kept: z.array(z.object({ id: stepId, name: z.string() })) };

const part = words.describe('Part ID or name');
const inside = 'Parent part ID or name';
const stages = z.array(words).min(1, 'specify at least one stage');

export const addPart = call({
  kind: 'change',
  help: 'Add a part to work with stages',
  words: ['name', 'part', 'stages...'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    part: words.describe(
      'Part name. Reusing a removed part name restores it with its files and reviews, so use a new name for a different part',
    ),
    stages: stages.describe('Stages for this part (ID or name)'),
    inside: words.optional().describe(inside),
    ...signed,
  }),
  gives: ofPart,
});

export const setPart = call({
  kind: 'change',
  help: 'Rename a part, change its parent part, or update its stages',
  words: ['name', 'part'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    part,
    rename: words.optional().describe('New part name'),
    inside: words.nullable().optional().describe(inside),
    stages: stages.optional().describe('All stages for this part, replacing its current stages'),
    ...signed,
  }),
  gives: ofPart.extend(kept),
});

export const removePart = call({
  kind: 'change',
  help: 'Remove a part (its files and reviews stay saved)',
  words: ['name', 'part'],
  takes: z.strictObject({ ...inProject, name: record, part, ...signed }),
  gives: ofPart.extend(kept),
});

export const plan = call({
  kind: 'change',
  help: 'Plan an optional stage, set step dependencies, or use a stage of other work',
  words: ['name', 'stage'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    ...atStep,
    stage: words.describe('Stage ID or name'),
    after: allOf(words)
      .optional()
      .describe(
        'Steps that must finish first (STAGE or PART.STAGE), replacing previous ones. Built-in stage order is already included. Use none to let a part start without waiting for the whole where the extension requires it',
      ),
    uses: allOf(words)
      .optional()
      .describe(
        'Steps of other work whose files this step uses (NAME for the same stage, or NAME/STAGE or NAME/PART.STAGE), replacing previous ones. Files are never copied. Use none to stop using them',
      ),
    ...signed,
  }),
  gives: gives.extend({
    step: stepId,
    /** Whether it waits for the whole because its extension says so. Left out where that says nothing about it. */
    waitsForWhole: z.boolean().exactOptional(),
  }),
});

export const unplan = call({
  kind: 'change',
  help: 'Remove an optional stage from the plan. Its files and reviews stay saved',
  words: ['name', 'stage'],
  takes: z.strictObject({ ...inProject, name: record, stage: words.describe('Stage ID or name'), ...signed }),
  gives: gives.extend(kept),
});
