import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Changes, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { calledOf } from '#backend/files/who.ts';
import type { calls } from '#calls/list.ts';
import { shownStep } from './shown-step.ts';
import { signedIfKnown, someone } from './signed.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';

/** Says who works on a step before it has any files. From then on it is whoever named or handed in the last ones. */
export function assignStep(now: Now, takes: TakesOf<'assign'>, all: Change): ReturnType<Changes<typeof calls.assign>> {
  const own = stepCalled(now, takes, false);
  const { step, title, saved, key } = own;
  const { files, live = [], maker } = step;
  if (files || live.length > 0) {
    const by = now.setup.team.find(({ id }) => id === maker?.by)?.name ?? maker?.by ?? 'somebody';
    throw new Refused(
      `${title} of ${saved.text.name} has files of ${by} already. Whoever names live files or hands in the next ones takes over`,
    );
  }
  const to = takes.user === null ? null : someone(now, takes.user);
  if ((maker?.by ?? null) === (to === null ? null : calledOf(to))) return shownStep(saved.id, key, false);
  const event = { what: 'assigned', ...signedIfKnown(now, takes), step: key, to } as const;
  addEvent(now, own, { event, id: undefined, fresh: [] }, all);
  return shownStep(saved.id, key, true);
}
