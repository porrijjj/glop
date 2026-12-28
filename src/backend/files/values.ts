/** What a record says for each of its properties. */
import type { TaskEvent } from './events.ts';
import type { Task } from './formats.ts';

type Saved = Task['properties'];
/** Of those that have a value. */
export type Values = Readonly<Record<string, NonNullable<Saved[string]>>>;

type Set = Extract<TaskEvent, { what: 'set' }>;

export interface Saying {
  readonly text: { readonly properties: Saved };
  readonly events: readonly (Set | { readonly what: Exclude<string, 'set'> })[];
}

const isSet = (event: Saying['events'][number]): event is Set => event.what === 'set';

/** What happened to its properties, each with the last value it got that way. */
export const setIn = ({ events }: Pick<Saying, 'events'>): Saved =>
  Object.fromEntries(events.filter(isSet).map(({ property, value }) => [property, value]));

/**
 * What happened last counts more than what its file says. A line with `null` there only keeps the place of a value, so that
 * Git can merge two that are given at the same time.
 */
export const valuesOf = (saved: Saying): Values =>
  Object.fromEntries(
    Object.entries({ ...saved.text.properties, ...setIn(saved) }).flatMap(([id, value]) =>
      value === null ? [] : [[id, value]],
    ),
  );
