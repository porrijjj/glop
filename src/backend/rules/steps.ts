/** Where the steps of a record stand. */
import { stagedProblems, type Planned } from './check.ts';
import { refuse } from './invalid.ts';
import { contentProblems, planOf, withMissing } from './plan.ts';
import { currentReport, revisionsOf } from './revision.ts';
import { askedProblems, type Unchosen } from './asked.ts';
import { type At, type Finish, finishOf, lacksChoice, sinceFinished, unchosenAt } from './finished.ts';
import type { StagedWork, StagedType, Review, Step, Validation } from './shapes.ts';
import type { User } from './team.ts';
import { resultsFor, validationsFor, worst } from './validations.ts';

/** How far a step, a part or a stage is. types.json has their names and order under `workflow_progress`. */
export type WorkflowProgress = 'needs changes' | 'changed' | 'in review' | 'in progress' | 'to do' | 'waiting' | 'done';

/** How far a review brings a step. */
export const reviewedAs = (verdict: Review['verdict']): WorkflowProgress => (verdict === 'approved' ? 'done' : verdict);

export interface StepWorkflow {
  readonly step: Step;
  readonly workflowProgress: WorkflowProgress;
  readonly revision: string;
  /** The steps that have to be done first. */
  readonly waiting: readonly string[];
  /** The validations without a result that its approvals cover although they need one, once something opened it again. */
  readonly reopened: readonly Validation[];
  /** What its stage requires and the record has no value for yet. */
  readonly unchosen: readonly Unchosen[];
}

/** Whether nobody approves this stage, so that somebody moves its steps by hand. */
export const isByHand = ({ stages }: Pick<StagedType, 'stages'>, stage: string): boolean =>
  stages.some(({ id, approval }) => id === stage && approval === null);

type Judged = Pick<StepWorkflow, 'workflowProgress' | 'reopened' | 'unchosen'>;

/** It is where somebody moved it, whatever is handed in since. Until then its first files begin it. */
const byHand = ({ moved, files, live = [] }: Step): WorkflowProgress =>
  moved ?? (files !== undefined || live.length > 0 ? 'in progress' : 'to do');

/** Where nothing is handed in for a step yet. */
const unmade = ({ live = [] }: Step): WorkflowProgress => (live.length > 0 ? 'in progress' : 'to do');

/** Nothing about these counts as finished while something has to be chosen, whether anything is handed in or not. */
const NEEDS_CHOICE: ReadonlySet<WorkflowProgress> = new Set(['to do', 'in progress', 'done']);

/**
 * What the files and the report of a step come to when it waits for nothing. `finish` is what finished it, if anything did.
 * Nothing in the record is wrong when it isn't done, so it is never refused.
 */
function reviewed(at: At, finish: Finish | undefined): Judged {
  const { type, work, step, revision } = at;
  const unchosen = unchosenAt(type, work, step);
  const only = (workflowProgress: WorkflowProgress): Judged => ({
    workflowProgress: unchosen.length > 0 && NEEDS_CHOICE.has(workflowProgress) ? 'in review' : workflowProgress,
    reopened: [],
    unchosen,
  });
  const report = currentReport(step, revision);
  if (!step.files && !finish) return only(unmade(step));
  if (!finish && !report && (step.report || step.finished?.revision !== undefined)) return only('changed');
  const isFailed = worst(resultsFor(validationsFor(type, work, step), { report })) === 'fail';
  if (report?.review?.verdict === 'needs changes' || isFailed) return only('needs changes');
  if (!finish) return only('in review');
  const { reopened, unchosen: lost, isDone } = sinceFinished(at, finish);
  if (isDone) return { workflowProgress: 'done', reopened, unchosen: lost };
  return { workflowProgress: step.files ? 'in review' : only(unmade(step)).workflowProgress, reopened, unchosen: lost };
}

/**
 * Nobody reviews a step that somebody moves by hand, so while something has to be chosen it is only not done yet. What was
 * approved before its stage needed no approval stays done until somebody moves it.
 */
function movedByHand(at: At, finish: Finish | undefined): Judged {
  const { type, work, step } = at;
  const found = reviewed(at, finish);
  if (step.moved === undefined && found.workflowProgress === 'done') return found;
  const workflowProgress = byHand(step);
  // Other files open nothing here, so what finished it still counts then
  const before = finish ?? finishOf(step);
  const isDone = workflowProgress === 'done' && before !== undefined && !lacksChoice(at, before);
  const unchosen = isDone ? [] : unchosenAt(type, work, step);
  const isOpen = workflowProgress === 'done' && unchosen.length > 0;
  return { workflowProgress: isOpen ? 'in progress' : workflowProgress, reopened: [], unchosen };
}

const WAITING = { workflowProgress: 'waiting', reopened: [], unchosen: [] } as const;

/**
 * Where a step stands that waits for no other. With `isStrict` it has to have everything that is required today, as for
 * somebody who finishes it now.
 */
export function standing(
  type: StagedType,
  work: StagedWork,
  { step, revision }: Pick<StepWorkflow, 'step' | 'revision'>,
  isStrict = false,
): Judged {
  const at = { type, work, step, revision, isStrict };
  return (isByHand(type, step.stage) ? movedByHand : reviewed)(at, finishOf(step, revision));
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
      ...(waiting.length > 0 ? WAITING : standing(type, work, { step, revision })),
    });
  }
  return new Map(
    [...whole.steps.keys()].flatMap((key) => {
      const row = found.get(key);
      return row ? [[key, row] as const] : [];
    }),
  );
}
