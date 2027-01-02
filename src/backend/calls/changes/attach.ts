/** Adds files to a step. That never changes its status. */
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { attachedBy } from './attached.ts';
import { withNeeded } from './needed-too.ts';
import { refuseOtherTypes } from './other-types.ts';
import { placesOf, refuseLocked } from './own-files.ts';
import { sentBefore, shownStep } from './shown-step.ts';
import { signedBy } from './signed.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';

export const attach: Changes<typeof calls.attach> = (now, takes, all) => {
  const who = signedBy(now, takes);
  const before = sentBefore(now, takes, 'attached');
  if (before) return (after) => ({ ...before(after), removed: [], leftOut: [], brought: [], lacking: [] });

  const own = stepCalled(now, takes, 'attach');
  refuseLocked(own);
  const { saved, key } = own;
  const { brought, lacking, ...needed } = withNeeded(now, own, takes, all);
  const came = { brought: [...brought], lacking: [...lacking] };
  const made = attachedBy(now, own, who, { ...needed, fileInfo: takes.fileInfo }, all);
  if (!made) return (after) => ({ ...shownStep(saved.id, key, false)(after), removed: [], leftOut: [], ...came });
  const { event, fresh, removed, leftOut } = made;
  refuseOtherTypes(now, own, event);
  addEvent(now, own, { event, id: takes.id, fresh }, all);
  return (after) => ({ ...shownStep(saved.id, key, true)(after), removed: placesOf(own, removed), leftOut, ...came });
};
