/** Everything somebody can do with the parts of an asset, and with the steps it goes through. */
import { z } from 'zod';
import { atStep, call, inProject, record, version } from './call.ts';
import { asset } from './shapes/asset.ts';
import { allOf, stepId, words } from './shapes/ids.ts';
import { mismatches, names, row } from './shapes/records.ts';

const gives = z.object({
  version,
  row,
  /** Whether something was saved. Otherwise it was like this before. */
  isNew: z.boolean(),
  /** As it is afterwards. Left out while nobody can say where it stands. */
  asset: asset.exactOptional(),
  names,
  mismatches,
});
const ofPart = gives.extend({
  /** The ID of the part. */
  part: z.string(),
});
/** The steps that are no longer there. What was handed in for them stays saved, and counts again once they are back. */
const kept = { kept: z.array(z.object({ id: stepId, name: z.string() })) };

const part = words.describe('Part ID or name');
const inside = 'Parent part ID or name';
const stages = z.array(words).min(1, 'specify at least one stage');

export const addPart = call({
  kind: 'change',
  help: 'Add a part to an asset',
  words: ['name', 'part', 'stages...'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    part: words.describe(
      'Part name. Reusing a removed part name restores it and its hand-ins, so use a new name for a different part',
    ),
    stages: stages.describe('Stages for this part (ID or name)'),
    inside: words.optional().describe(inside),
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
  }),
  gives: ofPart.extend(kept),
});

export const removePart = call({
  kind: 'change',
  help: 'Remove a part from an asset (previous hand-ins stay saved)',
  words: ['name', 'part'],
  takes: z.strictObject({ ...inProject, name: record, part }),
  gives: ofPart.extend(kept),
});

export const plan = call({
  kind: 'change',
  help: 'Add an optional stage to an asset or set step dependencies',
  words: ['name', 'stage'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    ...atStep,
    stage: words.describe('Stage ID or name'),
    after: allOf(words)
      .optional()
      .describe(
        'Steps that must finish first (STAGE or PART.STAGE), replacing previous ones. Built-in stage order is already included',
      ),
  }),
  gives: gives.extend({ step: stepId }),
});

export const unplan = call({
  kind: 'change',
  help: 'Remove an optional stage from an asset. Its hand-ins stay saved',
  words: ['name', 'stage'],
  takes: z.strictObject({ ...inProject, name: record, stage: words.describe('Stage ID or name') }),
  gives: gives.extend(kept),
});
