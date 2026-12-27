import type { Changes } from '#backend/calls/does.ts';
import { leftOutOf } from '#backend/files/left-out.ts';
import { isSameMade } from '#backend/files/hand-in.ts';
import { addressOf, handedIn, withoutLinks } from '#backend/rules/files.ts';
import type { calls } from '#calls/list.ts';
import { givenFiles } from './given-files.ts';
import { shownStep } from './shown-step.ts';
import { signedBy } from './signed.ts';
import { stepCalled } from './step-called.ts';
import { addEvent, sentBefore } from './step-event.ts';

export const handIn: Changes<typeof calls.handIn> = (now, takes, all) => {
  const who = signedBy(now, takes);
  const before = sentBefore(now, takes, 'handed in');
  if (before) return (after) => ({ ...before(after), left: [], leftOut: [] });

  const own = stepCalled(now, takes, 'hand in');
  const { saved, step, key, history } = own;
  const { folder = '' } = saved;
  const { made, copies, named } = givenFiles(now, own, takes, all);
  const follows = history.last('handed in', key);
  // Two from different branches are brought together also by one that says the same as either
  if (follows.length <= 1 && isSameMade(made, step))
    return (after) => ({ ...shownStep(saved.id, key, false)(after), left: [], leftOut: [] });

  const files = handedIn({ ...step, attachments: [], ...made });
  const event = { what: 'handed in', who, step: key, ...(follows.length > 0 && { follows }), ...made } as const;
  addEvent(now, own, { event, id: takes.id, fresh: [...withoutLinks(files), ...copies] }, all);
  const leftOut = leftOutOf(own, named);
  const names = new Set(files.map(addressOf));
  const left = withoutLinks(handedIn(step)).filter(({ path }) => !names.has(path));
  return (after) => ({
    ...shownStep(saved.id, key, true)(after),
    leftOut,
    left: left.map(({ path }) => (folder === '' ? path : `${folder}/${path}`)),
  });
};
