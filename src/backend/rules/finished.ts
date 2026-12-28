/**
 * What opens a step again that somebody finished. When the work changes, it opens, and everything that is required by then
 * counts. When only the rules change, nothing does.
 */
import { suitsWork, unchosenFor } from './asked.ts';
import type { JudgedBy, StagedType, StagedWork, Step, Validation } from './shapes.ts';
import { currentReport } from './revision.ts';
import type { StepWorkflow } from './steps.ts';
import { outcomeOf, resultsFor, unsettled, validationsFor, withoutResult } from './validations.ts';

/** A step with what decides where it stands. */
export interface At {
  readonly type: StagedType;
  readonly work: StagedWork;
  readonly step: Step;
  readonly revision: string;
  /** Whether everything that is required today counts, whatever finished it. */
  readonly isStrict: boolean;
}
/** The approval or the move to done that finished a step. */
export interface Finish {
  readonly judged_by?: JudgedBy;
}

/** What finished a step, only with what it has now when that is given as `revision`. */
export function finishOf({ finished, report }: Step, revision?: string): Finish | undefined {
  const isNow = (one: { readonly revision?: string }) => revision === undefined || one.revision === revision;
  if (finished && isNow(finished)) return finished;
  return report && isNow(report) && report.review?.verdict === 'approved' ? report.review : undefined;
}

/** What the stage of this step requires and nobody has chosen yet. */
export function unchosenAt(type: StagedType, work: StagedWork, { stage }: Step) {
  const at = type.stages.find((one) => one.id === stage);
  return at ? unchosenFor(type, work, at) : [];
}

/** The record as it was when that happened, or as it is now when nobody knows. */
const thenOf = (work: StagedWork, { judged_by: judgedBy }: Finish): StagedWork =>
  judgedBy ? { ...work, properties: judgedBy.properties ?? {} } : work;

/** Whether a value that its stage requires has gone since. One that nobody had to choose then was never missing. */
export function lacksChoice({ type, work, step, isStrict }: At, finish: Finish): boolean {
  const before = new Set(unchosenAt(type, thenOf(work, finish), step).map(({ property }) => property.id));
  return unchosenAt(type, work, step).some(({ property }) => isStrict || !before.has(property.id));
}

interface Since extends Pick<StepWorkflow, 'reopened' | 'unchosen'> {
  readonly isDone: boolean;
}

/**
 * Where that leaves it. The rules of today are asked about the record as it is and as it was then: only what they ask for
 * because of a difference opens the step, and so does a result that somebody has to look at. Without what it was then, it is
 * taken for the same.
 */
export function sinceFinished(at: At, finish: Finish): Since {
  const { type, work, step, revision, isStrict } = at;
  const { report: _, ...bare } = step;
  const report = currentReport(step, revision);
  const now = report ? { ...bare, report } : bare;
  const then = thenOf(work, finish);

  const validations = validationsFor(type, work, step);
  const open = unsettled(type, validations, now);
  const lacking = new Set([...withoutResult(validations, now), ...open]);
  const results = resultsFor(validations, { report });
  const isLoud = ({ id }: Validation) => report?.unseen?.includes(id) === true;
  // One that isn't required only has to be looked at when it passed after something else
  const asked = validations.filter((one) =>
    one.required
      ? lacking.has(one) || report?.review?.validations.includes(one.id) !== true
      : isLoud(one) && outcomeOf(one, results) === 'pass',
  );
  const isOpen =
    open.length > 0 || asked.some((one) => isStrict || !suitsWork(one, then) || isLoud(one)) || lacksChoice(at, finish);
  return isOpen
    ? { reopened: asked, unchosen: unchosenAt(type, work, step), isDone: false }
    : { reopened: [], unchosen: [], isDone: true };
}
