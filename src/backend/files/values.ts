/** What a record says for each of its properties. */
import type { ByHandEvent } from './events.ts';
import type { ByHandWork } from './formats.ts';
import { calledOf, whoFrom } from './who.ts';

type Saved = ByHandWork['properties'];
/** Of those that have a value. */
export type Values = Readonly<Record<string, NonNullable<Saved[string]>>>;

type Set = Extract<ByHandEvent, { what: 'set' }>;
type Assigned = Extract<ByHandEvent, { what: 'assigned' }>;

export interface Saying {
  readonly text: { readonly properties: Saved };
  readonly events: readonly (Set | Assigned | { readonly what: Exclude<string, 'set' | 'assigned'> })[];
}

/** Who works on a record has an event of its own, which says the same of a step. */
const ASSIGNEE = 'assignee';

const isSet = (event: Saying['events'][number]): event is Set => event.what === 'set';
/** Whoever has one step doesn't have the whole record. */
const isAssigned = (event: Saying['events'][number]): event is Assigned =>
  event.what === 'assigned' && !('step' in event);

/** The property that got a value with an event. */
export const withSet = (event: Set | Assigned): Pick<Set, 'property' | 'value'> =>
  isSet(event) ? event : { property: ASSIGNEE, value: event.to && calledOf(event.to) };

/** The event that gives a property a value. */
export function setting(property: string, value: Set['value']): Omit<Set, 'who'> | Omit<Assigned, 'who'> {
  if (property !== ASSIGNEE) return { what: 'set', property, value };
  return { what: 'assigned', to: value === null ? null : whoFrom({ by: String(value) }) };
}

/** What happened to its properties, each with the last value it got that way. */
export const setIn = ({ events }: Pick<Saying, 'events'>): Saved =>
  Object.fromEntries(
    events
      .filter((event) => isSet(event) || isAssigned(event))
      .map(withSet)
      .map(({ property, value }) => [property, value]),
  );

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
