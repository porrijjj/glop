/** The status that somebody wants to set for a step. */
import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import type { StatusOfStep } from '#backend/rules/progress.ts';
import type { GivenStatus } from '#backend/rules/shapes.ts';
import { statusesOf } from '#backend/rules/staged.ts';
import { hasReview, type StepWorkflow } from '#backend/rules/step.ts';
import { choose } from './choose.ts';
import { overridesCalled } from './overrides-called.ts';
import type { StepHere } from './step-called.ts';
import { refuseLostNote } from './with-note.ts';

type Takes = TakesOf<'move'>;

interface Named {
  readonly to: StatusOfStep;
  /** What that is called. */
  readonly name: string;
  /** Whether it says what somebody thinks of the files. */
  readonly isReview: boolean;
}
export interface Setting extends Named, Pick<GivenStatus, 'overridden'> {
  readonly found: StepWorkflow;
}

/** What only a reviewer can say. */
const REVIEWING = ['revision', 'evidence', 'userType', 'override'] as const;
const OPTIONS = { revision: '--revision', evidence: '--evidence', userType: '--user-type', override: '--override' };

/** Refuses what nobody would find again, instead of leaving it out without a word. */
export function refuseReviewing(takes: Takes): void {
  const said = REVIEWING.filter((one) => takes[one] !== undefined).map((one) => OPTIONS[one]);
  if (said.length > 0)
    throw new Refused(`Only a stage review accepts ${said.join(' and ')}. Omit ${said.length > 1 ? 'them' : 'it'}`);
}

/** Whether the step has this status already, for the same files. Then there is nothing to save. */
function isThere(to: StatusOfStep, { step, given, workflowProgress }: StepWorkflow): boolean {
  const { to: now = 'to do', given: then } = step.status ?? {};
  if (now !== to) return false;
  if (to === 'in review') return then?.files === given.files;
  return to !== 'done' || workflowProgress === 'done' || workflowProgress === 'waiting';
}

export function statusNamed({ type, step, title }: StepHere, { status }: Takes): Named {
  const isReviewed = hasReview(type, step.stage);
  const { id: to, name } = choose(statusesOf(isReviewed), status, `a status of ${title}`);
  return { to, name, isReview: isReviewed && (to === 'done' || to === 'needs changes') };
}

/** None when the step has it already. */
export function statusCalled(own: StepHere, named: Named, found: StepWorkflow, takes: Takes): Setting | undefined {
  const { step, title } = own;
  const { to, name, isReview } = named;
  if (!isReview) refuseReviewing(takes);
  if (takes.override && to !== 'done') throw new Refused('--override can only be used when setting Done. Omit it');
  if (!isThere(to, found)) return { ...named, found, ...overridesCalled(own, found, takes) };
  if (takes.override)
    throw new Refused(`${title} is already ${name}. Set it to In progress first to review it again with an override`);
  refuseLostNote(takes, step.status?.note, title, name);
  return undefined;
}
