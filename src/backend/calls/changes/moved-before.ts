import { Refused } from '#backend/cache/refused.ts';
import type { SavedRecord } from '#backend/files/read.ts';
import { shownRecord } from './shown.ts';
import { shownStep } from './shown-step.ts';

/** What was saved already because somebody sent it before. */
export function movedBefore(
  { id: record, events }: SavedRecord,
  id: string | undefined,
): ReturnType<typeof shownStep> | ReturnType<typeof shownRecord> | undefined {
  const before = events.find((event) => event.id === id);
  if (!before) return undefined;
  if (before.what !== 'moved' && before.what !== 'canceled') throw new Refused(`ID ${id} is already in use`);
  return 'step' in before ? shownStep(record, before.step, false) : shownRecord(record);
}
