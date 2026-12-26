import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import { taskNow } from '#backend/files/now.ts';
import type { calls } from '#calls/list.ts';
import { assignStep } from './assign-step.ts';
import { changeable } from './changeable.ts';
import { shownRecord } from './shown.ts';
import { signedIfKnown, userIn } from './signed.ts';

export const assign: Changes<typeof calls.assign> = (now, takes, all) => {
  const { saved } = changeable(now, takes.name);
  if (saved.kind === 'assets') return assignStep(now, takes, all);
  if ((takes.stage ?? takes.part) !== undefined)
    throw new Refused(`${saved.text.name} is not an asset, so leave out the stage and part`);
  const to = takes.user === null ? null : userIn(now, takes.user);
  if ((taskNow(saved)?.assignee ?? null) !== to)
    all.happened('tasks', saved.place, {
      what: 'assigned',
      to: to === null ? null : { user: to },
      ...signedIfKnown(now, takes),
    });
  return shownRecord(saved.id);
};
