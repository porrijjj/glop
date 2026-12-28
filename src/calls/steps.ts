/** Everything somebody can do with a step of an asset: hand in what they made, and judge what is handed in. */
import { z } from 'zod';
import { atStep, call, inProject, record, signed, version } from './call.ts';
import { asset } from './shapes/asset.ts';
import { fileInfo, leftOut } from './shapes/files.ts';
import { allOf, anyPath, eventId, path, stepId, words } from './shapes/ids.ts';
import { mismatches, names, row, userType } from './shapes/records.ts';

const onStep = {
  ...inProject,
  name: record,
  ...atStep,
  id: eventId.optional().describe('Optional idempotency ID so retries do not duplicate this event'),
  ...signed,
};

/** `file` is what can be named as evidence, and so in all of these. */
const judging = (file: typeof path) => ({
  ...onStep,
  revision: z
    .string()
    .regex(/^[0-9a-f]{8,64}$/iu, 'use the revision from glopper show, or its first 8 hex characters')
    .describe('Revision inspected, as glopper show prints it, or its first 8 characters'),
  finding: words.describe('What was seen or measured, in Markdown'),
  evidence: z
    .array(file)
    .min(1, 'provide at least one file or omit this option')
    .optional()
    .describe('Evidence files (files outside the asset folder are copied into its evidence/ folder)'),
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
  mismatches,
});

/** What was wrong in what was said about its files before. */
const lacking = { leftOut: z.array(leftOut) };

const naming = (file: typeof path) =>
  z.strictObject({
    ...onStep,
    files: allOf(file).describe(
      'Live files you are still changing, replacing previous ones. May include web links when the stage allows them. Not reviewed until handed in',
    ),
  });

export const live = call({
  kind: 'change',
  help: 'Set live files for a stage or part',
  words: ['name', 'files...'],
  takes: naming(path),
  fromTerminal: naming(anyPath),
  gives: gives.extend(lacking),
});

const handingIn = (file: typeof path) =>
  z.strictObject({
    ...onStep,
    files: z
      .array(file)
      .min(1, 'provide at least one file')
      .describe('All files for this step, replacing previous ones. May include web links when the stage allows them'),
    attachments: z
      .array(file)
      .optional()
      .describe('Supporting files, such as the working file they were exported from'),
    note: words.optional().describe('Note for the reviewer'),
    fileInfo: z
      .record(file, fileInfo)
      .optional()
      .describe(
        'Metadata for a file, replacing previous info, such as {"note": "Why it is there", "sources": [{"file": "another file of the asset"}, {"name": "Bell", "author": "Creator", "link": "https://…", "license": {"name": "CC BY 4.0"}}], "tools": [{"name": "Mixer", "version": "2.1"}]}. Use "sources": "none" if there are no external sources',
      ),
  });

export const handIn = call({
  kind: 'change',
  help: 'Hand in files for a stage or part',
  words: ['name', 'files...'],
  takes: handingIn(path),
  fromTerminal: handingIn(anyPath),
  gives: gives.extend({
    /** What was handed in before and no longer is. */
    left: z.array(path),
    ...lacking,
  }),
});

const validating = (file: typeof path) =>
  z.strictObject({
    ...judging(file),
    validation: words.describe('Validation ID or name'),
    outcome: z.enum(['pass', 'fail', 'open']).describe('Result outcome'),
    against: file
      .optional()
      .describe(
        'Reference file to compare evidence against (a handed-in file from this or an earlier step, or another evidence file)',
      ),
    file: path.optional().describe('Specific file this result applies to (path or unique file name)'),
    where: words.optional().describe('Location it is about. Replaces any previous result for the same place'),
  });

export const result = call({
  kind: 'change',
  help: 'Record a validation result',
  words: ['name', 'validation', 'outcome', 'finding'],
  takes: validating(path),
  fromTerminal: validating(anyPath),
  gives,
});

const reviewing = (file: typeof path) =>
  z.strictObject({
    ...judging(file),
    verdict: z.enum(['approved', 'needs changes']).describe('Review verdict (you cannot review your own work)'),
    userType: userType
      .optional()
      .describe('Whether the reviewer is a person or an agent (required for reviewers outside the team)'),
  });

export const review = call({
  kind: 'change',
  help: 'Approve a hand-in or request changes',
  words: ['name', 'verdict', 'finding'],
  takes: reviewing(path),
  fromTerminal: reviewing(anyPath),
  gives,
});
