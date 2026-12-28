/** Where a record stands with its files as they are now, and what is wrong with it. */
import type { Media } from '#backend/cache/media.ts';
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import { branchProblems, type CurrentStaged, currentStaged } from '#backend/files/current.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { type StagedStatus, stagedStatus } from '#backend/rules/staged.ts';
import { typeWith } from '#backend/rules/staged-type.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { workflowOf, type StepWorkflow } from '#backend/rules/steps.ts';
import { alsoWrong, saidProblems } from './property-problems.ts';
import { asOnDisk, lookFor, type OnDisk, lostProblems, missingProblems, turnedProblems } from './on-disk.ts';

type StagedWork = CurrentStaged['work'];

export interface Standing extends Pick<CurrentStaged, 'history' | 'ever' | 'today'> {
  /** With its files as they are now, and as they were handed in. */
  readonly work: StagedWork;
  readonly recorded: StagedWork;
  /** None while it breaks a rule. */
  readonly now: { readonly steps: ReadonlyMap<string, StepWorkflow>; readonly whole: StagedStatus } | undefined;
  readonly problems: Readonly<ReturnType<typeof saidProblems>>;
}

interface FilesNow {
  /** None while nobody knows where they are. */
  readonly found?: OnDisk;
  /** What keeps somebody from opening one, such as another program. */
  readonly closed?: readonly string[];
}

function filesOf(work: StagedWork, folder: string | undefined, media: Pick<Media, 'look'>): FilesNow {
  if (folder === undefined) return {};
  try {
    return { found: lookFor(work, folder, media) };
  } catch (error) {
    if (error instanceof Invalid) return { closed: error.problems };
    throw error;
  }
}

export function standingOf(
  saved: SavedStaged,
  { setup, ...here }: ExtensionHere & { readonly setup: Pick<Setup, 'users' | 'properties'> },
  media: Pick<Media, 'look'>,
): Standing {
  const { types, unknown } = here;
  const { work: recorded, ...known } = currentStaged(types.get(saved.stagedType), saved, setup.users);
  const wrong = saidProblems(saved, here, setup);
  if (unknown !== undefined) return { ...known, work: recorded, recorded, now: undefined, problems: wrong };
  const { found, closed = [] } = filesOf(recorded, saved.folder, media);
  if (closed.length > 0)
    return {
      ...known,
      work: recorded,
      recorded,
      now: undefined,
      problems: [...branchProblems(recorded, known.history), ...wrong, ...closed],
    };
  const work = found ? asOnDisk(recorded, found) : recorded;
  const problems: ReturnType<typeof saidProblems> = [
    ...branchProblems(recorded, known.history),
    ...(found ? turnedProblems(recorded, found) : []),
    ...wrong,
  ];
  try {
    const type = typeWith(types, work.type);
    const steps = workflowOf(type, work, setup.users, known.ever.paths);
    const whole = stagedStatus(type, work, steps);
    const revisions = new Map(Array.from(steps, ([key, step]) => [key, step.revision]));
    problems.push(...(found ? missingProblems(type, work, revisions, found) : lostProblems(work, saved.shut)));
    return { ...known, work, recorded, now: { steps, whole }, problems };
  } catch (error) {
    if (error instanceof Invalid)
      return { ...known, work, recorded, now: undefined, problems: alsoWrong(problems, error.problems) };
    throw error;
  }
}
