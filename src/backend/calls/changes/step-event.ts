/** Adds what somebody did to a step. */
import type { Standing } from '#backend/cache/made/standing.ts';
import type { Now } from '#backend/cache/now.ts';
import type { Change } from '#backend/files/change.ts';
import type { StagedEvent } from '#backend/files/events.ts';
import { areDone, countedStages } from '#backend/rules/staged.ts';
import { begun } from './begun.ts';
import { checkStaged } from './checked.ts';
import type { StepHere } from './step-called.ts';

interface Adding {
  readonly event: StagedEvent;
  readonly id: string | undefined;
  /** Files it lists for the first time. */
  readonly fresh: Parameters<typeof checkStaged>[4];
}

/** The same with all stages of the record and what its other steps have, when this finishes it. Only `after` it can anybody say so. */
function withStages(event: StagedEvent, own: StepHere, { now: after }: Standing): StagedEvent {
  if (event.what !== 'moved' || event.to !== 'done' || !after) return event;
  const stages = [...new Set([...countedStages(own.type, own.work, own.stands), own.step.stage])];
  if (!areDone(stages, after.steps)) return event;
  const said = new Set([own.key, ...Object.keys(event.given?.earlier ?? {})]);
  const prints = after.steps.get(own.key)?.prints ?? new Map<string, string>();
  const others = Object.fromEntries([...prints].filter(([key]) => after.steps.has(key) && !said.has(key)));
  return { ...event, stages, ...(Object.keys(others).length > 0 && { others }) };
}

/** Gives where the record then stands. */
export function addEvent(now: Now, own: StepHere, { event, id: given, fresh }: Adding, all: Change): Standing {
  const id = given ?? all.newId();
  const { saved, here } = own;
  const text = begun(own, all);
  const at = new Date();
  const events = [...saved.events, { ...event, id, at, order: at }];
  const stands = checkStaged(now, here, { ...saved, text, events }, saved, fresh);
  all.happened(saved.place, withStages(event, own, stands), id);
  return stands;
}
