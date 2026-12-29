/** Who has the next move of a step, and when somebody else has to be named for it. */
import { namedAt, turnAt } from '#backend/cache/made/turn.ts';
import { type Setup, userWith } from '#backend/cache/setup.ts';
import { isMaker } from '#backend/rules/makers.ts';
import { turnOf } from '#backend/rules/progress.ts';
import { makersIn, type StepWorkflow } from '#backend/rules/step.ts';
import { atStep } from './at-step.ts';
import type { StagedHere } from './saved.ts';

/** While it waits, that is whoever was named ahead. */
export function nextIn({ history, work }: StagedHere, key: string, found: StepWorkflow, setup: Setup) {
  const who = found.workflowProgress === 'waiting' ? namedAt : turnAt;
  return work.canceled ? undefined : who(setup, history, key, found);
}

const KINDS = { person: 'a person', agent: 'an agent' };

/** What is wrong with whoever has the next move, or nothing. */
function lackOf({ type }: StagedHere, found: StepWorkflow, by: string | undefined, { users }: Setup): string {
  const isReview = turnOf(found) === 'review';
  if (by === undefined) return isReview ? 'Needs a reviewer' : 'Needs an assignee';
  if (!isReview) return '';
  if (isMaker(users, makersIn(found.step), by)) return 'Needs a reviewer who did not make it';
  const { by: kinds } = type.approval;
  const kind = userWith({ users }, by)?.type;
  const isFine = kind === undefined || kinds.includes(kind);
  return isFine ? '' : `Needs ${kinds.map((one) => KINDS[one]).join(' or ')} to review`;
}

/** Why somebody has to be named for the next move, and how. */
export function unnamedIn(own: StagedHere, found: StepWorkflow, by: string | undefined, setup: Setup) {
  const hasNext = !own.work.canceled && turnOf(found) !== undefined;
  const lack = hasNext ? lackOf(own, found, by, setup) : '';
  const how = ['glopper assign', own.saved.id, 'USER', ...atStep(own.type, found.step)].join(' ');
  return lack === '' ? {} : { unnamed: `${lack}. Name one with ${how}` };
}
