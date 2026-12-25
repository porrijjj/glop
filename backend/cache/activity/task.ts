/** Everything that happened to an epic or a task. */
import type { Item } from '#backend/cache/item.ts';
import type { Setup } from '#backend/cache/setup.ts';
import { calledOf } from '#backend/files/who.ts';
import type { SavedTask } from '#backend/files/read.ts';
import { commentHappening } from './comments.ts';
import { eventItem, type Happening } from './event.ts';

type Event = SavedTask['events'][number];

export function taskEvents({ id, text, events }: SavedTask, { tasks, team, collections }: Setup): Item[] {
  const nameOf = (status: string) => tasks.statuses.find((one) => one.id === status)?.name ?? status;
  let status = '';

  function happening(event: Exclude<Event, { what: 'deleted' }>): Happening {
    if (event.what === 'commented') return commentHappening(event, undefined, { status });
    const { who, at, what, to } = event;
    const own = { id: event.id, at, ...(who && { who }) };
    if (what === 'assigned') {
      if (to === null) return { ...own, kind: 'assigned', says: 'Assignee removed' };
      const called = calledOf(to);
      const user = 'user' in to ? team.find((one) => one.id === to.user) : undefined;
      return { ...own, kind: 'assigned', says: `Assigned to ${user?.name ?? called}`, ...(user && { whom: user.id }) };
    }
    status = collections.ids.choice('', 'status', to);
    const isNew = what === 'created';
    return { ...own, kind: isNew ? 'plan' : 'moved', says: `${isNew ? 'Added' : 'Moved'} to ${nameOf(to)}`, status };
  }

  return events.flatMap((event) =>
    event.what === 'deleted' ? [] : eventItem({ id, area: '', type: text.type }, happening(event)),
  );
}
