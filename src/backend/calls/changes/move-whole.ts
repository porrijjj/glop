/** Sets the status of an epic or a task, or cancels any other record. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { goesThroughStages, type SavedRecord } from '#backend/files/read.ts';
import { cancel } from './cancel.ts';
import { moveTask } from './move-task.ts';
import { shownRecord } from './shown.ts';
import { refuseReviewing } from './status-called.ts';

export function moveWhole(
  now: Before,
  saved: SavedRecord,
  takes: TakesOf<'move'>,
  all: Change,
): ReturnType<typeof shownRecord> {
  refuseReviewing(takes);
  if (goesThroughStages(saved)) cancel(now, saved, takes, all);
  else moveTask(now, saved, takes, all);
  return shownRecord(saved.id);
}
