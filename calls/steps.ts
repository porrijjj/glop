/** Everything somebody can do with a step of an asset: hand in what they made, and judge what is handed in. */
import { z } from 'zod';
import { atStep, call, inProject, record, signed, version } from './call.ts';
import { asset } from './shapes/asset.ts';
import { fileInfo } from './shapes/files.ts';
import { anyPath, eventId, path, stepId, words } from './shapes/ids.ts';
import { names, row, userType } from './shapes/records.ts';

const onStep = {
  ...inProject,
  name: record,
  ...atStep,
  id: eventId.optional().describe('A new ID for this. With one it happens only once, even when it is sent twice'),
  ...signed,
};

/** `file` is what can be named as evidence, and so in all of these. */
const judging = (file: typeof path | typeof anyPath) => ({
  ...onStep,
  revision: z
    .string()
    .regex(/^[0-9a-f]{8,64}$/iu, 'use the revision that show gives, or its first 8 letters')
    .describe('The revision that was looked at, as show gives it, or its first 8 letters'),
  finding: words.describe('What was seen or measured, in Markdown'),
  evidence: z
    .array(file)
    .min(1, 'this names no file, so leave it out')
    .optional()
    .describe('Files that show it. One from outside the folder of the asset is copied into evidence/ there'),
});

const gives = z.object({
  version,
  row,
  /** The step this was about. */
  step: stepId,
  /** Whether something was saved. Otherwise all of it had been said before. */
  isNew: z.boolean(),
  /** As it is afterwards. Left out while nobody can say where it stands. */
  asset: asset.exactOptional(),
  names,
});

const naming = (file: typeof path | typeof anyPath) =>
  z.strictObject({
    ...onStep,
    files: z
      .array(file)
      .describe(
        'All files somebody still changes, in place of those named before, or none. Nobody reviews them before they are handed in',
      ),
  });

export const live = call({
  kind: 'change',
  help: 'Name the files that somebody still changes for a stage or a part',
  words: ['name', 'files...'],
  takes: naming(path),
  fromTerminal: naming(anyPath),
  gives,
});

const handingIn = (file: typeof path | typeof anyPath) =>
  z.strictObject({
    ...onStep,
    files: z
      .array(file)
      .min(1, 'name a file')
      .describe(
        'All files of the step, in place of those it had. Where a stage allows it, also the address of a website',
      ),
    attachments: z
      .array(file)
      .optional()
      .describe('Files that belong with them, such as the working file they were made from'),
    note: words.optional().describe('What a reviewer has to know'),
    fileInfo: z
      .record(file, fileInfo)
      .optional()
      .describe(
        'What is known about a file, in place of all that was, such as {"note": "Why it is there", "sources": [{"file": "another file of the asset"}, {"name": "Bell", "author": "Who made it", "link": "https://…", "license": {"name": "CC BY 4.0"}}], "tools": [{"name": "Mixer", "version": "2.1"}]}. Its sources are "none" when nothing in it is from somewhere else',
      ),
  });

export const handIn = call({
  kind: 'change',
  help: 'Hand in the files of a stage or a part',
  words: ['name', 'files...'],
  takes: handingIn(path),
  fromTerminal: handingIn(anyPath),
  gives: gives.extend({
    /** What was handed in before and no longer is. */
    left: z.array(path),
  }),
});

const validating = (file: typeof path | typeof anyPath) =>
  z.strictObject({
    ...judging(file),
    validation: words.describe('The validation: its ID or name'),
    outcome: z.enum(['pass', 'fail', 'open']).describe('How it went'),
    against: file
      .optional()
      .describe('What the evidence is compared with: a file handed in here or before, or another file of the evidence'),
    file: path.optional().describe('The file it is about, if not all of them, or only its name when no other has it'),
    where: words.optional().describe('The place it is about. A result takes the place of the last one about the same'),
  });

export const result = call({
  kind: 'change',
  help: 'Record what a validation found',
  words: ['name', 'validation', 'outcome', 'finding'],
  takes: validating(path),
  fromTerminal: validating(anyPath),
  gives,
});

const reviewing = (file: typeof path | typeof anyPath) =>
  z.strictObject({
    ...judging(file),
    verdict: z.enum(['approved', 'needs changes']).describe('What the reviewer decided. Nobody reviews their own work'),
    userType: userType.optional().describe('Whether it is a person or an agent, for a reviewer who is not on the team'),
  });

export const review = call({
  kind: 'change',
  help: 'Approve what is handed in, or ask for changes',
  words: ['name', 'verdict', 'finding'],
  takes: reviewing(path),
  fromTerminal: reviewing(anyPath),
  gives,
});
