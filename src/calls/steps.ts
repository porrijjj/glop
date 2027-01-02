/** What somebody can do with a step besides setting its status: attach files, and say what a validation found. */
import { z } from 'zod';
import { atStep, call, inProject, record, signed, version } from './call.ts';
import { workflow } from './shapes/workflow.ts';
import { fileInfo, leftOut } from './shapes/files.ts';
import { anyPath, eventId, path, stepId, words } from './shapes/ids.ts';
import { OPENS_ONE, opening, opensOne } from './shapes/program.ts';
import { looked } from './shapes/looked.ts';
import { mismatches, names, row } from './shapes/records.ts';

const onStep = {
  ...inProject,
  name: record,
  ...atStep,
  id: eventId.optional().describe('Optional idempotency ID so retries do not duplicate this event'),
  ...signed,
};

const gives = z.object({
  version,
  row,
  /** The step this was about. */
  step: stepId,
  /** Whether something was saved. Otherwise all of it had been said before. */
  isNew: z.boolean(),
  /** As it is afterwards. Left out while nobody can say where it stands. */
  workflow: workflow.exactOptional(),
  names,
  mismatches,
});

const attaching = (file: typeof path) =>
  z
    .strictObject({
      ...onStep,
      files: z
        .array(file)
        .optional()
        .describe(
          'Main files to attach. Existing files stay attached, except in a single-file stage where a new file replaces the current one. May include web links when the stage allows them. A folder that contains index.html attaches everything in it; for a game, name its folder',
        ),
      supporting: z
        .array(file)
        .optional()
        .describe('Supporting files to attach, such as the working file a main file was exported from'),
      ...opening,
      fileInfo: z
        .record(file, fileInfo)
        .optional()
        .describe(
          'Metadata for a file, replacing previous info, such as {"note": "Why it is there", "sources": [{"file": "another of its files"}, {"name": "Bell", "author": "Creator", "link": "https://…", "license": {"name": "CC BY 4.0"}}], "tools": [{"name": "Mixer", "version": "2.1"}]}. Use "sources": "none" if there are no external sources',
        ),
    })
    .refine(opensOne, OPENS_ONE);

export const attach = call({
  kind: 'change',
  help: 'Attach files to a stage or part, along with the files they need. Whoever attaches a file counts as one of its makers and cannot review it',
  words: ['name', 'files...'],
  takes: attaching(path),
  fromTerminal: attaching(anyPath),
  gives: gives.extend({
    /** The main file that gave way to a new one. */
    removed: z.array(path),
    /** Those that came along because another one needs them, as supporting files. */
    brought: z.array(path),
    /** What one of them needs or loads and that isn't attached with it, one sentence each. */
    lacking: z.array(z.string()),
    /** The folders outside of the project that it has files in from now on, each with its full path on this computer. */
    outside: z.array(z.object({ name: z.string(), folder: z.string() })),
    /** The links that are saved with another address, which always means the same. */
    links: z.array(z.object({ from: z.string(), to: z.string() })),
    /** The folders that somebody named, with how many files came from each and how large those are together. */
    folders: z.array(z.object({ folder: z.string(), files: z.number(), bytes: z.number() })),
    /** What was wrong in what was said about its files before. */
    leftOut: z.array(leftOut),
  }),
});

export const detach = call({
  kind: 'change',
  help: 'Detach files from a stage or part (the files themselves stay)',
  words: ['name', 'files...'],
  takes: z.strictObject({
    ...onStep,
    files: z.array(words).min(1, 'provide at least one file').describe('Files to detach, by path or unique file name'),
  }),
  gives: gives.extend({ removed: z.array(path) }),
});

const validating = (file: typeof path) =>
  z.strictObject({
    ...onStep,
    ...looked(file),
    finding: words.describe('What was seen or measured, in Markdown'),
    validation: words.describe('Validation ID or name'),
    outcome: z.enum(['pass', 'fail', 'open']).describe('Result outcome'),
    against: file
      .optional()
      .describe(
        'Reference file to compare evidence against (an attached file from this or an earlier step, or another evidence file)',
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

/** What a tool decided that Glopper ran itself. Nobody else can say that, so it is in no list and nothing outside can ask for it. */
export const decide = call({
  kind: 'change',
  help: 'Save what a tool decided',
  takes: z.strictObject({
    ...inProject,
    name: record,
    ...atStep,
    ...signed,
    /** The one the tool looked at. */
    revision: z.string(),
    validation: z.string(),
    /** Without a version it is one of the project. */
    tool: z.object({ id: z.string(), version: z.string().exactOptional() }),
    results: z.array(
      z.object({
        file: z.string().optional(),
        outcome: z.enum(['pass', 'fail']),
        finding: z.string(),
        /** Where the files lie that the tool made. */
        evidence: z.array(z.string()),
      }),
    ),
  }),
  gives,
});
