/** Everything somebody can do with the parts of an asset, and with the steps it goes through. */
import { z } from 'zod';
import { atStep, call, inProject, record, version } from './call.ts';
import { asset } from './shapes/asset.ts';
import { stepId, words } from './shapes/ids.ts';
import { names, row } from './shapes/records.ts';

const gives = z.object({
  version,
  row,
  /** Whether something was saved. Otherwise it was like this before. */
  isNew: z.boolean(),
  /** As it is afterwards. Left out while nobody can say where it stands. */
  asset: asset.exactOptional(),
  names,
});
const ofPart = gives.extend({
  /** The ID of the part. */
  part: z.string(),
});
/** The steps that are no longer there. What was handed in for them stays saved, and counts again once they are back. */
const kept = { kept: z.array(z.object({ id: stepId, name: z.string() })) };

const part = words.describe('The part: its ID or name');
const inside = 'The part it is inside of: its ID or name';
const stages = z.array(words).min(1, 'name a stage');

export const addPart = call({
  kind: 'change',
  help: 'Add a part to an asset',
  words: ['name', 'part', 'stages...'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    part: words.describe(
      'What the part is called. One that was removed comes back under its name, with all that was handed in for it, so a different part needs a different name',
    ),
    stages: stages.describe('The stages it goes through, each by its ID or name'),
    inside: words.optional().describe(inside),
  }),
  gives: ofPart,
});

export const setPart = call({
  kind: 'change',
  help: 'Change what a part of an asset is called, what it is inside of, or its stages',
  words: ['name', 'part'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    part,
    rename: words.optional().describe('Its new name'),
    inside: words.nullable().optional().describe(`${inside}, or none`),
    stages: stages.optional().describe('All stages it goes through, in place of those it had'),
  }),
  gives: ofPart.extend(kept),
});

export const removePart = call({
  kind: 'change',
  help: 'Remove a part from an asset. What was handed in for it stays saved',
  words: ['name', 'part'],
  takes: z.strictObject({ ...inProject, name: record, part }),
  gives: ofPart.extend(kept),
});

export const plan = call({
  kind: 'change',
  help: 'Begin an optional stage of an asset, or say what a step waits for',
  words: ['name', 'stage'],
  takes: z.strictObject({
    ...inProject,
    name: record,
    ...atStep,
    stage: words.describe('The stage: its ID or name'),
    after: z
      .array(words)
      .optional()
      .describe(
        'The steps that have to be done first, in place of those named before, or none. Each is STAGE or PART.STAGE. Those that always come first need no words',
      ),
  }),
  gives: gives.extend({ step: stepId }),
});

export const unplan = call({
  kind: 'change',
  help: 'Take an optional stage out of an asset again. What was handed in for it stays saved',
  words: ['name', 'stage'],
  takes: z.strictObject({ ...inProject, name: record, stage: words.describe('The stage: its ID or name') }),
  gives: gives.extend(kept),
});
