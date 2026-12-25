/** Adds what somebody did to a step, once however often they send it. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Change } from '#backend/files/change.ts';
import type { AssetEvent } from '#backend/files/events.ts';
import { newId } from '#backend/files/ids.ts';
import { begun } from './begun.ts';
import { assetCalled } from './changeable.ts';
import { checkAsset } from './checked.ts';
import { shownStep } from './shown-step.ts';
import type { StepHere } from './step-called.ts';

/** What was saved already because somebody sent it before. */
export function sentBefore(
  now: Now,
  { name, id }: { readonly name: string; readonly id?: string | undefined },
  what: AssetEvent['what'],
): ReturnType<typeof shownStep> | undefined {
  if (id === undefined) return undefined;
  const saved = assetCalled(now, name);
  const before = saved.events.find((event) => event.id === id);
  if (!before) return undefined;
  if (before.what !== what || !('step' in before)) throw new Refused(`Something else already has the ID ${id}`);
  return shownStep(saved.id, before.step, false);
}

interface Adding {
  readonly event: AssetEvent;
  readonly id: string | undefined;
  /** Files it lists for the first time. */
  readonly fresh: Parameters<typeof checkAsset>[4];
}

/** Gives where the asset then stands. A hand-in and a review also keep the revision their step then has. */
export function addEvent(
  now: Now,
  own: StepHere,
  { event, id = newId(), fresh }: Adding,
  all: Change,
): ReturnType<typeof checkAsset> {
  const { saved, here, key } = own;
  const text = begun(own, all);
  const at = new Date();
  const events = [...saved.events, { ...event, id, at, order: at }];
  const stands = checkAsset(now, here, { ...saved, text, events }, saved, fresh);
  const revision = stands.now?.steps.get(key)?.revision;
  const isNamed = event.what === 'handed in' || event.what === 'reviewed';
  all.happened('assets', saved.place, isNamed && revision !== undefined ? { ...event, revision } : event, id);
  return stands;
}
