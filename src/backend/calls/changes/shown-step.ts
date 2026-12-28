import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { workflowOfRecord } from '#backend/calls/shown/workflow.ts';
import { Mentioned } from '#backend/calls/shown/names.ts';
import { rowOf } from '#backend/calls/shown/row.ts';
import { savedStaged } from '#backend/calls/shown/saved.ts';
import type { Given } from '#calls/call.ts';
import type { result } from '#calls/steps.ts';
import { stagedCalled } from './changeable.ts';

type Shown = Given<(typeof result)['gives']>;

/** A record as it is once a change is saved. */
export const shownStaged =
  (id: string) =>
  (after: Now): Omit<Shown, 'step' | 'isNew'> => {
    const item = recordNamed(after.db, id);
    const record = after.items.record(item);
    const mentioned = new Mentioned(after);
    const own = savedStaged(after, record);
    return {
      version: after.version,
      row: rowOf(after, item, mentioned),
      ...(own && { workflow: workflowOfRecord(after, own, record, mentioned) }),
      names: mentioned.all(),
    };
  };

/** The same with the step this was about. */
export const shownStep =
  (id: string, step: string, isNew: boolean) =>
  (after: Now): Shown => ({ ...shownStaged(id)(after), step, isNew });

/** What was saved already because somebody sent it before. */
export function sentBefore(
  now: Now,
  { name, id }: { readonly name: string; readonly id?: string | undefined },
  what: 'handed in' | 'live' | 'reviewed' | 'validated',
): ReturnType<typeof shownStep> | undefined {
  if (id === undefined) return undefined;
  const saved = stagedCalled(now, name);
  const before = saved.events.find((event) => event.id === id);
  if (!before) return undefined;
  if (before.what !== what || !('step' in before)) throw new Refused(`ID ${id} is already in use`);
  return shownStep(saved.id, before.step, false);
}
