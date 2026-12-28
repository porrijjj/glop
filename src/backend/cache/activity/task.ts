/** Everything that happened to an epic or a task. */
import type { Item } from '#backend/cache/item.ts';
import { nameOf } from '#backend/cache/said-names.ts';
import type { Setup } from '#backend/cache/setup.ts';
import type { SavedTask } from '#backend/files/read.ts';
import { answerHappening, commentHappening, questionsOf } from './comments.ts';
import { eventItem, type Happening } from './event.ts';

type Event = SavedTask['events'][number];

export function taskEvents(saved: SavedTask, setup: Setup): Item[] {
  const { id, text, events } = saved;
  const { collections } = setup;
  const idOf = (own: string) => collections.ids.choice('', 'status', own);
  // With a wrong clock somebody can say something before it was there
  let status = events.flatMap((event) => (event.what === 'created' ? idOf(event.to) : []))[0] ?? '';

  const questions = questionsOf(saved, setup);
  const threads = new Map(events.flatMap((event) => (event.what === 'commented' ? [[event.id, event.answers]] : [])));
  function happening(event: Exclude<Event, { what: 'deleted' }>): Happening {
    if (event.what === 'commented') return commentHappening(event, { status }, { question: questions.get(event.id) });
    if (event.what === 'answered')
      return answerHappening(event, threads.get(event.comment) ?? event.comment, { status });
    const { who, at, order, what, to } = event;
    const own = { id: event.id, at, order, ...(who && { who }) };
    if (what === 'assigned') {
      if (to === null) return { ...own, kind: 'assigned', says: 'Assignee removed' };
      const called = 'user' in to ? nameOf('user', to.user) : to.name;
      return { ...own, kind: 'assigned', says: `Assigned to ${called}`, ...('user' in to && { whom: to.user }) };
    }
    status = idOf(to);
    const isNew = what === 'created';
    return {
      ...own,
      kind: isNew ? 'plan' : 'moved',
      says: `${isNew ? 'Added' : 'Moved'} to ${nameOf('status', to)}`,
      status,
    };
  }

  return events.flatMap((event) =>
    event.what === 'deleted' ? [] : eventItem({ id, type: text.type }, happening(event)),
  );
}
