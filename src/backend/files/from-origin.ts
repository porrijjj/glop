/** Tells what a fork has from its origin, which happened there and not to the fork. */
import type { StagedEvent } from './events.ts';
import type { Placed, SavedStaged } from './read.ts';

/**
 * That is about a step that has to stay as it was there, and from before there was a fork. With a clock that was fast it
 * can seem to be later, but then also later than it was saved here, which nothing is that happened here.
 */
export function isFromOrigin({
  text: { fork },
  events,
}: Pick<SavedStaged, 'text' | 'events'>): (event: Placed<StagedEvent>) => boolean {
  const began = events.find(({ what }) => what === 'created')?.at.getTime();
  return (event) =>
    fork !== null &&
    began !== undefined &&
    'step' in event &&
    event.step in fork.fixed &&
    (event.at.getTime() < began || event.at > event.order);
}
