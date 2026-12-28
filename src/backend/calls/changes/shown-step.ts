import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { workflowOfRecord } from '#backend/calls/shown/workflow.ts';
import { Mentioned } from '#backend/calls/shown/names.ts';
import { rowOf } from '#backend/calls/shown/row.ts';
import { savedStaged } from '#backend/calls/shown/saved.ts';
import type { Given } from '#calls/call.ts';
import type { result } from '#calls/steps.ts';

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
