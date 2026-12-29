/** Where one step stands. */
import { type Unchosen, unchosenFor } from './asked.ts';
import { addressOf, attachedTo, withoutLinks } from './files.ts';
import { type Difference, differenceOf, type GivenFor, isSame } from './given.ts';
import { countingProblems } from './counting.ts';
import { makersOf } from './makers.ts';
import { progressOf, type WorkflowProgress } from './progress.ts';
import { revisionOf } from './revision.ts';
import type { Result, StagedType, StagedWork, Step, Who } from './shapes.ts';
import type { User } from './team.ts';
import { askedAt } from './validations.ts';

export interface StepWorkflow {
  readonly step: Step;
  readonly workflowProgress: WorkflowProgress;
  /** What somebody would set a status for now. */
  readonly given: GivenFor;
  /** One fingerprint for its files and those of all it is built on. */
  readonly revision: string;
  /** The steps that have to be done first. */
  readonly waiting: readonly string[];
  /** What is different since it was done. */
  readonly since: Difference;
  /** Why the status that somebody set for it doesn't count. */
  readonly wrong: readonly string[];
  /** What its stage requires and the record has no value for yet. */
  readonly unchosen: readonly Unchosen[];
  /** What was found about the files as they are, about the same only once. */
  readonly results: readonly Result[];
  /** Whether it has the files that were last set to In review. */
  readonly isLocked: boolean;
}

/** Whether a stage needs a review. Anybody can set one without to done. */
export const hasReview = ({ stages }: Pick<StagedType, 'stages'>, stage: string): boolean =>
  stages.every(({ id, approval }) => id !== stage || approval !== null);

/** Everyone who can't review the files it has now. */
export const makersIn = ({ step: { made }, given }: Pick<StepWorkflow, 'step' | 'given'>): readonly Who[] =>
  made ? makersOf(made, given.files) : [];

export const hasFiles = ({ files = [] }: Pick<Step, 'files'>): boolean => files.length > 0;
export const hasAny = ({ files = [], supporting = [] }: Step) => files.length + supporting.length > 0;

const UNCHANGED: Difference = { files: false, earlier: [], values: [] };
/** Nobody can say that it is still the same. */
const UNKNOWN: Difference = { ...UNCHANGED, files: true };

/** What a result is about. */
const placeOf = ({ validation, file, where }: Result) => JSON.stringify([validation, file, where]);

/** With what the file it is about is called now. */
function named(step: Omit<Step, 'stage'>, result: Result): Result {
  const all = attachedTo(step);
  if (result.file === undefined || all.some((one) => addressOf(one) === result.file)) return result;
  const same = withoutLinks(all).find(({ sha256 }) => sha256 !== undefined && sha256 === result.sha256);
  return same ? { ...result, file: same.path } : result;
}

/** The last one about each, of those who looked at this. */
export function resultsAbout(step: Omit<Step, 'stage'>, given: GivenFor): Result[] {
  const about = (step.results ?? [])
    .filter((one) => isSame(differenceOf(one.about, given)))
    .map((one) => named(step, one));
  return [...new Map(about.map((one) => [placeOf(one), one])).values()];
}

/** A record with whoever is on the team. */
interface About {
  readonly type: StagedType;
  readonly work: StagedWork;
  readonly team: readonly User[];
}

/** Where a step stands that waits for these. */
export function standing(
  { type, work, team }: About,
  { step, given, waiting }: Pick<StepWorkflow, 'step' | 'given' | 'waiting'>,
): StepWorkflow {
  const { status, made } = step;
  const stage = type.stages.find(({ id }) => id === step.stage);
  const since = status?.given ? differenceOf(status.given, given, askedAt(type, step)) : UNKNOWN;
  const isReviewed = hasReview(type, step.stage);
  const wrong = isReviewed
    ? countingProblems(team, step, (id) => type.validations.find((one) => one.id === id)?.name ?? id)
    : [];
  const workflowProgress = progressOf({
    status: status?.to ?? 'to do',
    hasReview: isReviewed,
    isWaiting: waiting.length > 0,
    isWrong: wrong.length > 0,
    since,
  });
  const isOpen = workflowProgress !== 'waiting' && workflowProgress !== 'done';
  return {
    step,
    given,
    waiting,
    workflowProgress,
    revision: revisionOf(given),
    since: status?.to === 'done' ? since : UNCHANGED,
    wrong,
    unchosen: stage && isOpen ? unchosenFor(type, work, stage) : [],
    results: resultsAbout(step, given),
    isLocked: made?.asked.at(-1)?.files === given.files,
  };
}
