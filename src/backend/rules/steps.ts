/** Where the steps of a record stand. */
import { stagedProblems, type Planned } from './check.ts';
import { refuse } from './invalid.ts';
import { contentProblems, planOf, withMissing } from './plan.ts';
import { currentReport, revisionsOf } from './revision.ts';
import { askedProblems, type Unchosen, unchosenFor } from './asked.ts';
import type { StagedWork, StagedType, Review, Step, Validation } from './shapes.ts';
import type { User } from './team.ts';
import { resultsFor, unsettled, validationsFor, withoutResult, worst } from './validations.ts';

/** How far a step, a part or a stage is. types.json has their names and order under `workflow_progress`. */
export type WorkflowProgress = 'needs changes' | 'changed' | 'in review' | 'in progress' | 'to do' | 'waiting' | 'done';

/** What is said about a step that got this far. Unless somebody moves it by hand, it is done because somebody approved it. */
export const saidOf = (workflowProgress: WorkflowProgress, isMoved: boolean): string =>
  workflowProgress === 'done' && !isMoved ? 'approved' : workflowProgress;
/** How far a review brings a step. */
export const reviewedAs = (verdict: Review['verdict']): WorkflowProgress => (verdict === 'approved' ? 'done' : verdict);

export interface StepWorkflow {
  readonly step: Step;
  readonly workflowProgress: WorkflowProgress;
  readonly revision: string;
  /** The steps that have to be done first. */
  readonly waiting: readonly string[];
  /** The required validations without a result that its approvals cover, so it is open again. */
  readonly reopened: readonly Validation[];
  /** What its stage requires and the record has no value for yet. */
  readonly unchosen: readonly Unchosen[];
}

/** What the stage of this step requires and nobody has chosen yet. */
function unchosenAt(type: StagedType, work: StagedWork, { stage }: Step): Unchosen[] {
  const at = type.stages.find((one) => one.id === stage);
  return at ? unchosenFor(type, work, at) : [];
}

/** Whether nobody approves this stage, so that somebody moves its steps by hand. */
export const isByHand = ({ stages }: Pick<StagedType, 'stages'>, stage: string): boolean =>
  stages.some(({ id, approval }) => id === stage && approval === null);

type Judged = Pick<StepWorkflow, 'workflowProgress' | 'reopened'>;

const only = (workflowProgress: WorkflowProgress): Judged => ({ workflowProgress, reopened: [] });

/** It is where somebody moved it, whatever is handed in since. Until then its first files begin it. */
const byHand = ({ moved, files, live = [] }: Step): WorkflowProgress =>
  moved ?? (files !== undefined || live.length > 0 ? 'in progress' : 'to do');

/**
 * What the files and the report of a step come to when it waits for nothing. It is done while its approvals cover what is
 * required today, and one that was finished without an approval while nothing is required. Nothing in the record is wrong
 * when it isn't, so it is never refused.
 */
function reviewed(type: StagedType, validations: readonly Validation[], step: Step, revision: string): Judged {
  const { files, live = [], finished = false } = step;
  if (!files && !(finished && validations.every(({ required }) => !required)))
    return only(live.length > 0 ? 'in progress' : 'to do');
  const report = currentReport(step, revision);
  if (step.report && !report) return only('changed');
  const review = report?.review;
  const results = resultsFor(validations, step);
  if (review?.verdict === 'needs changes' || worst(results) === 'fail') return only('needs changes');
  if (!review && !finished) return only('in review');
  const open = unsettled(type, validations, step);
  const lacking = new Set([...withoutResult(validations, step), ...open]);
  const reopened = validations.filter(
    (validation) =>
      validation.required && (lacking.has(validation) || review?.validations.includes(validation.id) !== true),
  );
  return { workflowProgress: reopened.length > 0 || open.length > 0 ? 'in review' : 'done', reopened };
}

/** What was approved before its stage needed no approval stays done until somebody moves it. */
function judge(type: StagedType, validations: readonly Validation[], step: Step, revision: string): Judged {
  const found = reviewed(type, validations, step, revision);
  const isApproved = step.moved === undefined && found.workflowProgress === 'done';
  return isApproved || !isByHand(type, step.stage) ? found : only(byHand(step));
}

/** Nothing about these counts as finished while something has to be chosen, whether anything is handed in or not. */
const NEEDS_CHOICE: ReadonlySet<WorkflowProgress> = new Set(['to do', 'in progress', 'done']);

/** Where a step stands while something has to be chosen. Nobody reviews one that is moved by hand, so that is only not done yet. */
function unchosenAs(workflowProgress: WorkflowProgress, isMoved: boolean): WorkflowProgress {
  if (isMoved) return workflowProgress === 'done' ? 'in progress' : workflowProgress;
  return NEEDS_CHOICE.has(workflowProgress) ? 'in review' : workflowProgress;
}

const WAITING = { workflowProgress: 'waiting', reopened: [], unchosen: [] } as const;

/** Where a step stands that waits for no other. */
export function standing(type: StagedType, work: StagedWork, step: Step, revision: string) {
  const { workflowProgress, reopened } = judge(type, validationsFor(type, work, step), step, revision);
  const unchosen = unchosenAt(type, work, step);
  const stands = unchosen.length > 0 ? unchosenAs(workflowProgress, isByHand(type, step.stage)) : workflowProgress;
  return { workflowProgress: stands, reopened, unchosen } as const;
}

/**
 * Refuses a record that breaks a rule, or says where each of its steps stands, also those it still has to go through.
 * `earlier` are the files it ever had.
 */
export function workflowOf(
  type: StagedType,
  work: StagedWork,
  team: readonly User[],
  earlier: ReadonlySet<string> = new Set(),
): ReadonlyMap<string, StepWorkflow> {
  const planned = plannedAs(type, work, contentProblems);
  refuse(stagedProblems(type, planned, team, earlier));
  return standingIn(type, planned);
}

/**
 * The same for a record as it was at some earlier moment, which nobody can correct any more. So only a plan that can't be
 * followed is refused, and a mistake in one step says nothing about where the others stood.
 */
export const workflowThen = (type: StagedType, work: StagedWork): ReadonlyMap<string, StepWorkflow> =>
  standingIn(type, plannedAs(type, work));

function plannedAs(type: StagedType, work: StagedWork, problemsOf: typeof contentProblems = () => []): Planned {
  refuse(askedProblems(type, work));
  const plan = planOf(type, work, problemsOf(type, work));
  return { work, plan, revisions: revisionsOf(plan) };
}

function standingIn(type: StagedType, { work, plan, revisions }: Planned): ReadonlyMap<string, StepWorkflow> {
  // A stage that turns out to be missing never undoes work on a later one: it is in no revision, and only steps with
  // nothing handed in wait for it.
  const whole = planOf(type, withMissing(type, work));
  const allRevisions = new Map([...revisionsOf(whole), ...revisions]);
  const found = new Map<string, StepWorkflow>();
  for (const key of whole.order) {
    const step = whole.steps.get(key);
    const revision = allRevisions.get(key);
    if (!step || revision === undefined) continue;
    const hasBegun = step.files !== undefined || step.moved !== undefined;
    const waits = (hasBegun ? plan : whole).waits.get(key) ?? [];
    const waiting = waits.filter((other) => found.get(other)?.workflowProgress !== 'done');
    found.set(key, {
      step,
      revision,
      waiting,
      ...(waiting.length > 0 ? WAITING : standing(type, work, step, revision)),
    });
  }
  return new Map(
    [...whole.steps.keys()].flatMap((key) => {
      const row = found.get(key);
      return row ? [[key, row] as const] : [];
    }),
  );
}
