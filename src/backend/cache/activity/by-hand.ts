/** Everything that happened to work that somebody moves by hand. */
import type { Item } from '#backend/cache/item.ts';
import { nameOf } from '#backend/cache/said-names.ts';
import type { Setup } from '#backend/cache/setup.ts';
import type { SavedByHand } from '#backend/files/read.ts';
import { withSet } from '#backend/files/values.ts';
import { answerHappening, commentHappening, questionsOf } from './comments.ts';
import { eventItem, type Happening } from './event.ts';
import { setHappening } from './new-value.ts';

type Event = SavedByHand['events'][number];

export function byHandEvents(saved: SavedByHand, setup: Setup): Item[] {
  const { events } = saved;
  const { collections } = setup;
  const idOf = (own: string) => collections.ids.choice('', 'status', own);
  // With a wrong clock somebody can say something before it was there
  let status = events.flatMap((event) => (event.what === 'created' ? idOf(event.to) : []))[0] ?? '';

  const questions = questionsOf(saved, setup);
  const threads = new Map(events.flatMap((event) => (event.what === 'commented' ? [[event.id, event.answers]] : [])));
  function happening(event: Exclude<Event, { what: 'deleted' }>): Happening | undefined {
    if (event.what === 'commented') return commentHappening(event, { status }, { question: questions.get(event.id) });
    if (event.what === 'answered')
      return answerHappening(event, threads.get(event.comment) ?? event.comment, { status });
    if (event.what === 'set' || event.what === 'assigned')
      return setHappening({ ...event, ...withSet(event) }, saved, setup);
    const { who, at, order, what, to } = event;
    const own = { id: event.id, at, order, ...(who && { who }) };
    status = idOf(to);
    const isNew = what === 'created';
    return {
      ...own,
      kind: isNew ? 'plan' : 'moved',
      says: `${isNew ? 'Added' : 'Moved'} to ${nameOf('status', to)}`,
      status,
      ...(event.what === 'moved' && event.note !== undefined && { text: event.note }),
    };
  }

  return events.flatMap((event) => {
    const happened = event.what === 'deleted' ? undefined : happening(event);
    return happened ? eventItem(saved, happened) : [];
  });
}
