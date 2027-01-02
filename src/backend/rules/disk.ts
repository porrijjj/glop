/** Whether the files a record lists are there. */
import { attachedTo, evidenceIn, withoutLinks } from './files.ts';
import { licenseCopies } from './info.ts';
import type { Result, StagedType, StagedWork } from './shapes.ts';
import type { StepWorkflow } from './step.ts';
import { resultsFor, validationsFor } from './validations.ts';

/** What is known about a file that is there. */
export interface Found {
  readonly sha256: string;
  /** What `sha256` would be with each way to end a line. None for a file that isn't text. */
  readonly lineEndings: readonly string[];
  /** How large it is. Only while Git LFS hasn't downloaded it, and then `sha256` is still that of the file itself. */
  readonly toDownload?: number;
  /** It is in a folder outside of the project that this computer doesn't have, so nobody here knows what is in it. */
  readonly isAway?: true;
}

/** Why nobody here can look at such a file. */
export const whyAway = (called: string): string => `${called} is in a folder that is not on this computer`;

type Here = ReadonlyMap<string, Found>;

/** Whether a file is still what it was, as far as anybody here can tell. Git can change how its lines end. */
export const isStill = ({ sha256, lineEndings, isAway }: Found, before: string | undefined): boolean =>
  before !== undefined && (isAway === true || sha256 === before || lineEndings.includes(before));

/** The evidence of these results that isn't what somebody recorded. */
export const lostEvidence = (results: readonly Pick<Result, 'evidence'>[], found: Here): string[] => [
  ...new Set(
    withoutLinks(evidenceIn(results)).flatMap(({ path, sha256 }) => {
      const file = found.get(path);
      if (!file) return [`missing file ${path}`];
      return isStill(file, sha256) ? [] : [`${path} does not match the recorded revision`];
    }),
  ),
];

/**
 * The files that are gone, and evidence that is something else now. A file that somebody changed is still one of its step, and
 * nobody can record a new result for a validation that no longer applies, so what showed that one doesn't have to be there.
 */
export const fileProblems = (
  { type, work }: { readonly type: StagedType; readonly work: StagedWork },
  steps: ReadonlyMap<string, StepWorkflow>,
  found: Here,
): string[] =>
  [...steps].flatMap(([key, { step, results }]) => {
    const shown = [...resultsFor(validationsFor(type, work, step), results), ...(step.status ? [step.status] : [])];
    const attached = attachedTo(step);
    const needed = [
      ...withoutLinks(attached).map(({ path }) => path),
      ...[...attached, ...evidenceIn(shown)].flatMap(licenseCopies),
    ];
    const missing = [...new Set(needed)].filter((path) => !found.has(path)).map((path) => `missing file ${path}`);
    return [...missing, ...lostEvidence(shown, found)].map((problem) => `${key}: ${problem}`);
  });
