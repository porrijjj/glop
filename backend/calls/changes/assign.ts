import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import { taskNow } from '#backend/files/now.ts';
import type { SavedTask } from '#backend/files/read.ts';
import type { calls } from '#calls/list.ts';
import { changeable } from './changeable.ts';
import { shownRecord } from './shown.ts';
import { signedIfKnown, userIn } from './signed.ts';

function task(now: Now, name: string): SavedTask {
  const { saved } = changeable(now, name);
  if ('parts' in saved) throw new Refused(`${saved.text.name} is an asset, and only an epic or a task has an assignee`);
  return saved;
}

export const assign: Changes<typeof calls.assign> = (now, takes, all) => {
  const saved = task(now, takes.name);
  const to = takes.user === null ? null : userIn(now, takes.user);
  if ((taskNow(saved)?.assignee ?? null) !== to)
    all.happened('tasks', saved.place, {
      what: 'assigned',
      to: to === null ? null : { user: to },
      ...signedIfKnown(now, takes),
    });
  return shownRecord(saved.id);
};
