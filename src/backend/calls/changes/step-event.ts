/** Adds what somebody did to a step. */
import type { Now } from '#backend/cache/now.ts';
import type { Change } from '#backend/files/change.ts';
import type { StagedEvent } from '#backend/files/events.ts';
import { newId } from '#backend/files/ids.ts';
import { begun } from './begun.ts';
import { checkStaged } from './checked.ts';
import { withStanding } from './judged-by.ts';
import type { StepHere } from './step-called.ts';

interface Adding {
  readonly event: StagedEvent;
  readonly id: string | undefined;
  /** Files it lists for the first time. */
  readonly fresh: Parameters<typeof checkStaged>[4];
}

/** Gives where the record then stands. */
export function addEvent(
  now: Now,
  own: StepHere,
  { event, id = newId(), fresh }: Adding,
  all: Change,
): ReturnType<typeof checkStaged> {
  const { saved, here } = own;
  const text = begun(own, all);
  const at = new Date();
  const events = [...saved.events, { ...event, id, at, order: at }];
  const stands = checkStaged(now, here, { ...saved, text, events }, saved, fresh);
  all.happened(saved.place, withStanding(event, own, stands), id);
  return stands;
}
