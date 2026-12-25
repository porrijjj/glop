/** Where the steps of an asset stand. */
import { assetProblems } from './check.ts';
import { Invalid, refuse } from './invalid.ts';
import { idsOf } from './lists.ts';
import { contentProblems, type Plan, planOf, withMissing } from './plan.ts';
import { currentReport, revisionsOf } from './revision.ts';
import type { Area, Asset, Review, Step, Validation } from './shapes.ts';
import { type GroupWithTags, tagGroupsFor, typeProblems } from './tags.ts';
import type { User } from './team.ts';
import { resultsFor, unsettled, validationsFor, withoutResult, worst } from './validations.ts';

/** How far a step, a part or a stage is. types.json has their names and order under `workflow`. */
export type WorkflowProgress = 'needs changes' | 'changed' | 'in review' | 'in progress' | 'to do' | 'waiting' | 'done';

/** What is said about a step that got this far. It is done because somebody approved it. */
export const saidOf = (workflow: WorkflowProgress): string => (workflow === 'done' ? 'approved' : workflow);
/** How far a review brings a step. */
export const reviewedAs = (verdict: Review['verdict']): WorkflowProgress => (verdict === 'approved' ? 'done' : verdict);

export interface StepWorkflow {
  readonly step: Step;
  readonly workflow: WorkflowProgress;
  readonly revision: string;
  /** The steps that have to be done first. */
  readonly waiting: readonly string[];
  /** The required validations its approval doesn't cover, so it no longer counts. */
  readonly reopened: readonly Validation[];
  /** The tag groups its stage requires and the asset has no tag of yet. */
  readonly unchosen: readonly GroupWithTags[];
}

/**
 * The tag groups the stage of this step requires and the asset has no tag of yet, each with the tags to choose from. One
 * choice is for the whole asset, also for its parts. A type that no tag of a group fits has nothing to choose there.
 */
function tagGroupsLeft(area: Area, { type, tags = [] }: Asset, { stage }: Step): GroupWithTags[] {
  const required = area.stages.find((one) => one.id === stage)?.requires ?? [];
  return tagGroupsFor(area, type).filter(
    ({ group, tags: fit }) => required.includes(group.id) && !fit.some((tag) => tags.includes(tag.id)),
  );
}

type Judged = Pick<StepWorkflow, 'workflow' | 'reopened'>;

const only = (workflow: WorkflowProgress): Judged => ({ workflow, reopened: [] });

/**
 * What the files and the report of a step come to when it waits for nothing. An approval counts only while it is earned by
 * the rules of today. Nothing in the asset is wrong when it is not, so it is never refused.
 */
function judge(area: Area, validations: readonly Validation[], step: Step, revision: string): Judged {
  if (!step.files) return only(step.live && step.live.length > 0 ? 'in progress' : 'to do');
  if (!step.report) return only('in review');
  const report = currentReport(step, revision);
  if (!report) return only('changed');
  const { review } = report;
  const results = resultsFor(validations, step);
  if (review?.verdict === 'needs changes' || worst(results) === 'fail') return only('needs changes');
  if (!review) return only('in review');
  const open = unsettled(area, validations, step);
  const lacking = new Set([...withoutResult(validations, step), ...open]);
  const reopened = validations.filter(
    (validation) => validation.required && (lacking.has(validation) || !review.validations.includes(validation.id)),
  );
  return { workflow: reopened.length > 0 || open.length > 0 ? 'in review' : 'done', reopened };
}

/** Nothing about these counts as finished while a tag is missing, whether anything is handed in or not. */
const NEEDS_TAG: ReadonlySet<WorkflowProgress> = new Set(['to do', 'in progress', 'done']);

const WAITING = { workflow: 'waiting', reopened: [], unchosen: [] } as const;

/** Where a step stands that waits for no other. */
export function standing(area: Area, asset: Asset, step: Step, revision: string) {
  const { workflow, reopened } = judge(area, validationsFor(area, asset, step), step, revision);
  const unchosen = tagGroupsLeft(area, asset, step);
  const needsTag = unchosen.length > 0 && NEEDS_TAG.has(workflow);
  return { workflow: needsTag ? 'in review' : workflow, reopened, unchosen } as const;
}

type Typeless = Asset | Omit<Asset, 'type'>;

/** Refuses an asset that breaks a rule, or says where each of its steps stands, also those it still has to go through. */
export function workflowOf(area: Area, asset: Typeless, team: readonly User[]): ReadonlyMap<string, StepWorkflow> {
  const planned = plannedAs(area, asset, contentProblems);
  refuse(assetProblems(area, planned.asset, planned.plan, planned.revisions, team));
  return standingIn(area, planned);
}

/**
 * The same for an asset as it was at some earlier moment, which nobody can correct any more. So only a plan that can't be
 * followed is refused, and a mistake in one step says nothing about where the others stood.
 */
export const workflowThen = (area: Area, asset: Asset): ReadonlyMap<string, StepWorkflow> =>
  standingIn(area, plannedAs(area, asset));

interface Planned {
  readonly asset: Asset;
  readonly plan: Plan;
  readonly revisions: ReadonlyMap<string, string>;
}

function plannedAs(area: Area, asset: Typeless, problemsOf: typeof contentProblems = () => []): Planned {
  if (!('type' in asset)) throw new Invalid([`Asset has no type, so set type to ${idsOf(area.types).join(' or ')}`]);
  if (asset.area !== area.id) throw new Invalid([`Asset belongs to ${asset.area}, expected ${area.name}`]);
  refuse(typeProblems(area, asset));
  const plan = planOf(area, asset, problemsOf(area, asset));
  return { asset, plan, revisions: revisionsOf(plan) };
}

function standingIn(area: Area, { asset, plan, revisions }: Planned): ReadonlyMap<string, StepWorkflow> {
  // A stage that turns out to be missing never undoes work on a later one: it is in no revision, and only steps with
  // nothing handed in wait for it.
  const whole = planOf(area, withMissing(area, asset));
  const allRevisions = new Map([...revisionsOf(whole), ...revisions]);
  const found = new Map<string, StepWorkflow>();
  for (const key of whole.order) {
    const step = whole.steps.get(key);
    const revision = allRevisions.get(key);
    if (!step || revision === undefined) continue;
    const waits = (step.files ? plan : whole).waits.get(key) ?? [];
    const waiting = waits.filter((other) => found.get(other)?.workflow !== 'done');
    found.set(key, {
      step,
      revision,
      waiting,
      ...(waiting.length > 0 ? WAITING : standing(area, asset, step, revision)),
    });
  }
  return new Map(
    [...whole.steps.keys()].flatMap((key) => {
      const row = found.get(key);
      return row ? [[key, row] as const] : [];
    }),
  );
}
