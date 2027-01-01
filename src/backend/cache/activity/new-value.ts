/** A new value of a property, as something that happened. */
import type { Facts } from '#backend/cache/item.ts';
import { addedFacts, addedRefers } from '#backend/cache/made/property-facts.ts';
import type { Whose } from '#backend/rules/shapes.ts';
import { nameOf } from '#backend/cache/said-names.ts';
import { type Setup, userWith } from '#backend/cache/setup.ts';
import type { StagedEvent, ByHandEvent } from '#backend/files/events.ts';
import type { Placed } from '#backend/files/read.ts';
import type { Happening } from './event.ts';

type Set = Omit<Placed<Extract<StagedEvent | ByHandEvent, { what: 'set' }>>, 'what'>;

/** A new value that a property got. None while nobody wants to see how it changed. */
export function setHappening(event: Set, whose: Whose, setup: Setup): Happening | undefined {
  const { id, at, order, who, property: called, value } = event;
  const property = setup.properties.withOwn.find((one) => one.id === called);
  if (property?.activity !== true) return undefined;
  const { choices, change } = property;
  const name = nameOf('property', called);
  const own = { id, at, order, ...(who && { who }), kind: change?.event ?? ('property' as const) };
  if (value === null) return { ...own, says: `${name} removed` };
  const says = change?.says ?? `${name}:`;
  const known = { [called]: value };
  const facts: Facts = {
    ...addedFacts(known, whose, setup),
    ...Object.fromEntries(addedRefers(known, whose, setup).map((one) => [one.property, one.all])),
  };
  const named = (one: string | number) => {
    const isChoice = choices !== 'any' && choices?.some((choice) => choice.id === one) === true;
    if (isChoice) return nameOf('choice', `${called} ${one}`);
    return userWith(setup, String(one)) ? nameOf('user', String(one)) : String(one);
  };
  const whole = `${says} ${[value].flat().map(named).join(', ')}`;
  const [shown] = Object.keys(facts);
  // What doesn't fit the property any more is still what somebody gave it
  if (shown === undefined) return { ...own, says: whole };
  return { ...own, says: whole, set: { property: called, facts, says } };
}
