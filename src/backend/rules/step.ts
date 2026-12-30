/** Where one step stands. */
import { type Unchosen, unchosenFor } from './asked.ts';
import { attachedTo, withoutLinks } from './files.ts';
import { type GivenFor, isAbout, isSame } from './given.ts';
import { countingProblems } from './counting.ts';
import { makersOf } from './makers.ts';
import { progressOf, type WorkflowProgress } from './progress.ts';
import { revisionOf } from './revision.ts';
import type { Result, StagedType, Step, Who } from './shapes.ts';
import type { User } from './team.ts';
import { type Printed, seenFrom, type Since, sinceDone, UNCHANGED } from './since.ts';

export interface StepWorkflow {
  readonly step: Step;
  readonly workflowProgress: WorkflowProgress;
  /** What somebody would set a status for now. */
  readonly given: GivenFor;
  /** The steps right before it that have files, and what comes before those that nobody reviews. */
  readonly direct: readonly string[];
  /** All steps that it is built on. */
  readonly below: readonly string[];
  /** Those of them that it is only built on because its extension has parts wait for the whole, also through others. */
  readonly byExtension: readonly string[];
  /** One fingerprint for its files and those of all it is built on. */
  readonly revision: string;
  /** The steps that have to be done first. */
  readonly waiting: readonly string[];
  /** The fingerprint of the files of each step that has some, so also of those that it isn't built on. */
  readonly prints: Printed['prints'];
  /** What is different since it was done. */
  readonly since: Since;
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
export const makersIn = (step: Omit<Step, 'stage'>): readonly Who[] =>
  step.made ? makersOf(step.made, attachedTo(step)) : [];

export const hasFiles = ({ files = [] }: Pick<Step, 'files'>): boolean => files.length > 0;
export const hasAny = ({ files = [], supporting = [] }: Step) => files.length + supporting.length > 0;

/** What a result is about. */
const placeOf = ({ validation, file, where }: Result) => JSON.stringify([validation, file, where]);

/** With what the file it is about is called now. */
function named(step: Omit<Step, 'stage'>, result: Result): Result {
  if (result.file === undefined || result.sha256 === undefined) return result;
  // Another file can have its name now
  const same = withoutLinks(attachedTo(step)).filter(({ sha256 }) => sha256 === result.sha256);
  const [first] = same;
  return first && !same.some(({ path }) => path === result.file) ? { ...result, file: first.path } : result;
}

/** A tool looks at everything each time, so only what it said last counts. */
function ofLastRun(results: readonly Result[]): Result[] {
  const last = new Map(results.map(({ validation, tool }) => [validation, tool?.run]));
  return results.filter(({ validation, tool }) => {
    const run = last.get(validation);
    return run === undefined || tool?.run === run;
  });
}

/**
 * One that is only about the files of its own step counts until somebody says something else about them. If they looked further,
 * what they said can end when an earlier step changes, and the one before it doesn't count again then.
 */
const isLast = (one: Result, i: number, all: readonly Result[]) =>
  one.looks_at !== 'step' ||
  !all
    .slice(i + 1)
    .some(
      (later) =>
        later.about.files === one.about.files &&
        (later.tool
          ? later.validation === one.validation && later.tool.run !== one.tool?.run
          : placeOf(later) === placeOf(one)),
    );

/** The last one about each, of those who looked at this. */
export function resultsAbout(step: Omit<Step, 'stage'>, given: GivenFor): Result[] {
  const all = (step.results ?? []).map((one) => named(step, one));
  const about = ofLastRun(all.filter(isLast).filter((one) => isAbout(one, given)));
  return [...new Map(about.map((one) => [placeOf(one), one])).values()];
}

/** A record with whoever is on the team. */
interface About extends Printed {
  readonly type: StagedType;
  readonly team: readonly User[];
}

type Own = Pick<StepWorkflow, 'step' | 'given' | 'direct' | 'below' | 'byExtension'>;
/** Which steps aren't done yet right before it. In place of one that doesn't count, it gives those before that one. */
type OpenBefore = (counts: (key: string) => boolean) => readonly string[];

/** Where a step stands. */
export function standing(about: About, own: Own, openBefore: OpenBefore): StepWorkflow {
  const { type, work, team } = about;
  const { step, given } = own;
  const { status, made } = step;
  const stage = type.stages.find(({ id }) => id === step.stage);
  const since = sinceDone(about, own);
  const isReviewed = hasReview(type, step.stage);
  const seen = seenFrom(work.steps, own);
  // Once anything opens it again, it waits for all that comes before it today
  const waiting = openBefore((key) => status?.to !== 'done' || !isSame(since) || seen(key).counts);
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
    ...own,
    waiting,
    prints: about.prints,
    workflowProgress,
    revision: revisionOf(given),
    since: status?.to === 'done' ? since : UNCHANGED,
    wrong,
    unchosen: stage && isOpen ? unchosenFor(type, work, stage) : [],
    results: resultsAbout(step, given),
    isLocked: made?.locked === given.files,
  };
}
