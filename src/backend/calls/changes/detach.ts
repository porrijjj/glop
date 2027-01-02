/** Takes files off a step. They stay where they are, and its status stays what it is. */
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { contentsOf } from '#backend/files/staged-files.ts';
import { withContents } from './attached.ts';
import { lastingFor } from './lasting.ts';
import { filesCalled, placesOf, refuseLocked } from './own-files.ts';
import { sentBefore, shownStep } from './shown-step.ts';
import { signedBy } from './signed.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';

export const detach: Changes<typeof calls.detach> = (now, takes, all) => {
  const who = signedBy(now, takes);
  const before = sentBefore(now, takes, 'attached');
  if (before) return (after) => ({ ...before(after), removed: [] });

  const own = stepCalled(now, takes, 'detach');
  refuseLocked(own);
  const { saved, key } = own;
  const removed = filesCalled(own, takes.files.map(lastingFor(now, own, takes.files).called));
  const contents = withContents(removed, contentsOf(saved, removed, all));
  const event = { what: 'attached', who, step: key, removed, ...contents } as const;
  addEvent(now, own, { event, id: takes.id, fresh: [] }, all);
  return (after) => ({ ...shownStep(saved.id, key, true)(after), removed: placesOf(own, removed) });
};
