/**
 * Whoever has the next move. Everything that names an assignee asks here. Nobody who left the team ever has it, so it goes on
 * to the next one who could.
 */
import { type Setup, userWith } from '#backend/cache/setup.ts';
import type { History } from '#backend/files/history.ts';
import { ID } from '#backend/files/ids.ts';
import type { SavedByHand } from '#backend/files/read.ts';
import { valuesOf } from '#backend/files/values.ts';
import { calledOf } from '#backend/files/who.ts';
import { type Category, isOver } from '#backend/rules/category.ts';
import { isMaker } from '#backend/rules/makers.ts';
import { turnOf } from '#backend/rules/progress.ts';
import { makersIn, type StepWorkflow } from '#backend/rules/step.ts';

type Users = Pick<Setup, 'users'>;

function isOnTeam(setup: Users, id: string): boolean {
  const user = userWith(setup, id);
  return user !== undefined && !user.archived;
}

/** Somebody who was never on the team can have been named, or have made a move. */
const isThere = (setup: Users, by: string) => !ID.test(by) || isOnTeam(setup, by);

/** The ID or the name of whoever was named for the next move of a step, also ahead of time. */
export function namedAt(setup: Users, history: History, key: string): string | undefined {
  const by = history.named(key)?.by;
  return by !== undefined && isThere(setup, by) ? by : undefined;
}

/** Whoever made that move last in this step. Nobody gets files to review that they made. */
function lastAt({ users }: Users, history: History, key: string, found: StepNow) {
  const turn = turnOf(found);
  const by = turn && history.last(key, turn)?.by;
  return by === undefined || (turn === 'review' && isMaker(users, makersIn(found.step), by)) ? undefined : by;
}

type StepNow = Pick<StepWorkflow, 'step' | 'workflowProgress' | 'isLocked'>;

/** Of a step: whoever was named for it, or made that move last, or added the record. None while there is no next move. */
export function turnAt(setup: Users, history: History, key: string, found: StepNow): string | undefined {
  if (turnOf(found) === undefined) return undefined;
  const last = lastAt(setup, history, key, found);
  const { addedBy } = history;
  return (
    namedAt(setup, history, key) ??
    (last !== undefined && isThere(setup, last) ? last : undefined) ??
    (addedBy !== undefined && isOnTeam(setup, addedBy) ? addedBy : undefined)
  );
}

/** Of work that somebody moves by hand. It stays with whoever was named, since only its project knows what each status asks for. */
export function assigneeOf(setup: Users, saved: SavedByHand, category: Category): string[] {
  if (isOver(category)) return [];
  const { assignee } = valuesOf(saved);
  const addedBy = saved.events.find(({ what }) => what === 'created')?.who;
  const all = [assignee ?? [], addedBy ? calledOf(addedBy) : []].flat().map(String);
  return all.filter((id) => isOnTeam(setup, id)).slice(0, 1);
}
