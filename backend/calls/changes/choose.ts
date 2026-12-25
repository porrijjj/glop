/** Finds what somebody means among the choices there are, however they write it. */
import { isCalled } from '#backend/cache/named.ts';
import { Refused } from '#backend/cache/refused.ts';
import { joined } from '#backend/rules/lists.ts';
import { fits } from '#backend/rules/properties.ts';
import type { Property } from '#backend/rules/shapes.ts';

interface Choice {
  readonly id: string;
  readonly name: string;
}
export type Value = string | number;
/** What somebody gives a property. Nothing takes away what it has. */
export type Given = Value | readonly Value[] | null;

/** `what` is what they choose, such as a status. */
export function choose<Of extends Choice>(choices: readonly Of[], text: string, what: string): Of {
  const found = choices.find(({ id }) => id === text) ?? choices.find((one) => isCalled(text, one));
  if (found) return found;
  const names = joined(choices.map(({ name }) => name));
  throw new Refused(`${text} is not ${what}${names === '' ? ', and there is none' : `. Use ${names}`}`);
}

/** Those that somebody gives a property, one or several. */
export function given(value: Given, property: Choice, several: boolean): Value[] {
  const all = value === null ? [] : [value].flat();
  if (all.length > 1 && !several)
    throw new Refused(`${property.name} takes only one value, not ${joined(all.map(String))}`);
  return all;
}

/** What is saved as a value of a property, which a command always gets as text. */
export function valueOf(property: Property, value: Value): Value {
  const { name, kind, choices = [] } = property;
  if (kind === 'choice') return choose(choices, String(value), `a value of ${name}`).id;
  const isNumber = (kind === 'number' || kind === 'share') && String(value).trim() !== '';
  const saved = isNumber ? Number(value) : String(value);
  if (!fits(property, saved)) throw new Refused(`${name} needs a ${kind}, not ${value}`);
  return saved;
}
