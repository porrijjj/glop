/** Where the steps of an asset stand. */
import { assetProblems, typeProblems } from './check.ts';
import { Invalid, refuse } from './invalid.ts';
import { idsOf } from './lists.ts';
import { planOf, withMissing } from './plan.ts';
import { currentReport, revisionsOf } from './revision.ts';
import type { Area, Asset, Step, Validation } from './shapes.ts';
import { type Choice, choicesFor } from './tags.ts';
import type { User } from './team.ts';
import { resultsFor, unsettled, validationsFor, withoutResult, worst } from './validations.ts';

/** How far a step, a part or a stage is. types.json has their names and order under `workflow`. */
export type Progress = 'needs changes' | 'changed' | 'in review' | 'in progress' | 'to do' | 'waiting' | 'done';

export interface StepStatus {
  readonly step: Step;
  readonly status: Progress;
  readonly revision: string;
  /** The steps that have to be done first. */
  readonly waiting: readonly string[];
  /** The required validations its approval doesn't cover, so it no longer counts. */
  readonly reopened: readonly Validation[];
  /** The tag groups its stage requires and the asset has no tag of yet. */
  readonly unchosen: readonly Choice[];
}

/**
 * The tag groups the stage of this step requires and the asset has no tag of yet, each with the tags to choose from. One
 * choice is for the whole asset, also for its parts. A type that no tag of a group fits has nothing to choose there.
 */
function choicesLeft(area: Area, { type, tags = [] }: Asset, { stage }: Step): Choice[] {
  const required = area.stages.find((one) => one.id === stage)?.requires ?? [];
  return choicesFor(area, type).filter(
    (choice) => required.includes(choice.group.id) && !choice.tags.some((tag) => tags.includes(tag.id)),
  );
}

type Judged = Pick<StepStatus, 'status' | 'reopened'>;

const only = (status: Progress): Judged => ({ status, reopened: [] });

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
  return { status: reopened.length > 0 || open.length > 0 ? 'in review' : 'done', reopened };
}

/** Nothing about these counts as finished while a tag is missing, whether anything is handed in or not. */
const NEEDS_TAG: ReadonlySet<Progress> = new Set(['to do', 'in progress', 'done']);

const WAITING = { status: 'waiting', reopened: [], unchosen: [] } as const;

/** Where a step stands that waits for no other. */
export function standing(area: Area, asset: Asset, step: Step, revision: string) {
  const { status, reopened } = judge(area, validationsFor(area, asset, step), step, revision);
  const unchosen = choicesLeft(area, asset, step);
  const needsTag = unchosen.length > 0 && NEEDS_TAG.has(status);
  return { status: needsTag ? 'in review' : status, reopened, unchosen } as const;
}

/** Refuses an asset that breaks a rule, or says where each of its steps stands, also those it still has to go through. */
export function statusesOf(
  area: Area,
  asset: Asset | Omit<Asset, 'type'>,
  team: readonly User[],
): ReadonlyMap<string, StepStatus> {
  if (!('type' in asset)) throw new Invalid([`Asset has no type, so set type to ${idsOf(area.types).join(' or ')}`]);
  if (asset.area !== area.id) throw new Invalid([`Asset belongs to ${asset.area}, expected ${area.name}`]);
  refuse(typeProblems(area, asset));
  const plan = planOf(area, asset);
  const revisions = revisionsOf(plan);
  refuse(assetProblems(area, asset, plan, revisions, team));

  // A stage that turns out to be missing never undoes work on a later one: it is in no revision, and only steps with
  // nothing handed in wait for it.
  const whole = planOf(area, withMissing(area, asset));
  const allRevisions = new Map([...revisionsOf(whole), ...revisions]);
  const found = new Map<string, StepStatus>();
  for (const key of whole.order) {
    const step = whole.steps.get(key);
    const revision = allRevisions.get(key);
    if (!step || revision === undefined) continue;
    const waits = (step.files ? plan : whole).waits.get(key) ?? [];
    const waiting = waits.filter((other) => found.get(other)?.status !== 'done');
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
