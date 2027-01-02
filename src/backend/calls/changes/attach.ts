/** Adds files to a step. That never changes its status. */
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { attachedBy } from './attached.ts';
import { refuseOtherTypes } from './other-types.ts';
import { placesOf, refuseLocked } from './own-files.ts';
import { sentBefore, shownStep } from './shown-step.ts';
import { signedBy } from './signed.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';
import { toAttach } from './to-attach.ts';

export const attach: Changes<typeof calls.attach> = (now, takes, all) => {
  const who = signedBy(now, takes);
  const before = sentBefore(now, takes, 'attached');
  if (before)
    return (after) => ({
      ...before(after),
      removed: [],
      leftOut: [],
      brought: [],
      lacking: [],
      outside: [],
      links: [],
      folders: [],
    });

  const own = stepCalled(now, takes, 'attach');
  refuseLocked(own);
  const { saved, key } = own;
  const { wanted, came } = toAttach(now, own, takes, all);
  const made = attachedBy(now, own, who, wanted, all);
  if (!made)
    return (after) => ({ ...shownStep(saved.id, key, false)(after), removed: [], leftOut: [], ...came(after) });
  const { event, fresh, removed, leftOut } = made;
  refuseOtherTypes(now, own, event);
  addEvent(now, own, { event, id: takes.id, fresh }, all);
  return (after) => ({
    ...shownStep(saved.id, key, true)(after),
    removed: placesOf(own, removed),
    leftOut,
    ...came(after),
  });
};
