import type { Changes } from '#backend/calls/does.ts';
import { isSameLive, liveOf } from '#backend/files/hand-in.ts';
import { leftOutOf } from '#backend/files/left-out.ts';
import { addressOf } from '#backend/rules/files.ts';
import type { calls } from '#calls/list.ts';
import { sentBefore, shownStep } from './shown-step.ts';
import { signedIfKnown } from './signed.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';

export const live: Changes<typeof calls.live> = (now, takes, all) => {
  const before = sentBefore(now, takes, 'live');
  if (before) return (after) => ({ ...before(after), leftOut: [] });

  const own = stepCalled(now, takes, 'live');
  const { saved, step, key, history } = own;
  const files = liveOf(saved, step, takes.files, all.root);
  const follows = history.last('live', key);
  if (follows.length <= 1 && isSameLive(files, step))
    return (after) => ({ ...shownStep(saved.id, key, false)(after), leftOut: [] });

  const event = {
    what: 'live',
    ...signedIfKnown(now, takes),
    step: key,
    ...(follows.length > 0 && { follows }),
    files,
  } as const;
  addEvent(now, own, { event, id: takes.id, fresh: [] }, all);
  // One that is about no file of these stays where it is
  const leftOut = leftOutOf(own, new Map(files.map(addressOf).map((called) => [called, [called]]))).filter(
    ({ file }) => file !== undefined,
  );
  return (after) => ({ ...shownStep(saved.id, key, true)(after), leftOut });
};
