/** Names whoever has the next move, together with another change. */
import type { Standing } from '#backend/cache/made/standing.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { calledOf } from '#backend/files/who.ts';
import { nextSteps } from '#backend/rules/next.ts';
import type { StagedType } from '#backend/rules/shapes.ts';
import { shownStep } from './shown-step.ts';
import { signedIfKnown, someone } from './signed.ts';
import type { StepHere } from './step-called.ts';

type Takes = Pick<TakesOf<'move'>, 'assignee' | 'by' | 'info'>;

/** The record, and what somebody just did to it. */
interface Of {
  readonly place: string;
  readonly type: StagedType;
  /** The step that was about. None for a new record. */
  readonly key?: string;
  readonly title: string;
}

/** Where the steps of the record stand after the change. */
interface Left extends Pick<Standing, 'work' | 'history'> {
  readonly stands: NonNullable<Standing['now']>['steps'] | undefined;
}

/** Gives whether that is anybody new. */
export function nameNext(
  now: Before,
  of: Of,
  left: Left,
  { assignee: called, ...signed }: Takes,
  all: Change,
): boolean {
  if (called === undefined) return false;
  const next = nextSteps(of.type, left.work, left.stands ?? new Map(), of.key);
  if (next.length === 0) throw new Refused(`No next step can start after ${of.title}. Omit --assignee`, 'assignee');
  const to = someone(now, called);
  const fresh = next.filter((step) => left.history.named(step)?.by !== calledOf(to));
  for (const step of fresh) all.happened(of.place, { what: 'assigned', ...signedIfKnown(now, signed), step, to });
  return fresh.length > 0;
}

/** The step after a change, with whoever was named together with it. Without `after` nothing else about it is new. */
export function shownWithNext(now: Before, own: StepHere, after: Standing | undefined, takes: Takes, all: Change) {
  const { saved, key, title, type } = own;
  const left = after ? { ...after, stands: after.now?.steps } : own;
  const isNamed = nameNext(now, { place: saved.place, type, key, title }, left, takes, all);
  return shownStep(saved.id, key, after !== undefined || isNamed);
}
