/** Where a record stands with its files as they are now, and what is wrong with it. */
import type { Media } from '#backend/cache/media.ts';
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import { type CurrentStaged, currentStaged } from '#backend/files/current.ts';
import { type StagedStatus, stagedStatus } from '#backend/rules/staged.ts';
import { typeWith } from '#backend/rules/staged-type.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { fileProblems } from '#backend/rules/disk.ts';
import { reviewProblems, workflowOf } from '#backend/rules/steps.ts';
import { alsoWrong, saidProblems } from './property-problems.ts';
import { asOnDisk, lookFor, type OnDisk, lostProblems } from './on-disk.ts';

type StagedWork = CurrentStaged['work'];

export interface Standing extends Pick<CurrentStaged, 'history' | 'ever'> {
  /** With its files as they are now, and as they were when somebody last saved what is in them. */
  readonly work: StagedWork;
  readonly recorded: StagedWork;
  /** None while it breaks a rule. */
  readonly now: { readonly steps: ReturnType<typeof workflowOf>; readonly whole: StagedStatus } | undefined;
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
  saved: Parameters<typeof currentStaged>[0],
  { setup, ...here }: ExtensionHere & { readonly setup: Pick<Setup, 'users' | 'properties'> },
  media: Pick<Media, 'look'>,
): Standing {
  const { types, unknown } = here;
  const { work: recorded, ...known } = currentStaged(saved);
  const wrong = saidProblems(saved, here, setup);
  const { found, closed = [] } = unknown === undefined ? filesOf(recorded, saved.folder, media) : {};
  const nowhere = { ...known, work: recorded, recorded, now: undefined };
  if (unknown !== undefined || closed.length > 0) return { ...nowhere, problems: [...wrong, ...closed] };
  const work = found ? asOnDisk(recorded, found) : recorded;
  try {
    const type = typeWith(types, work.type);
    const steps = workflowOf(type, work, setup.users, known.ever.paths);
    const whole = stagedStatus(type, work, steps);
    const lost = found ? fileProblems(steps, found) : lostProblems(work, saved.shut);
    return {
      ...known,
      work,
      recorded,
      now: { steps, whole },
      problems: [...wrong, ...reviewProblems(steps, setup.users), ...lost],
    };
  } catch (error) {
    if (error instanceof Invalid) return { ...nowhere, work, problems: alsoWrong(wrong, error.problems) };
    throw error;
  }
}
