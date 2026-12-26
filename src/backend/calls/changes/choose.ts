/** Finds what somebody means among the choices there are, however they write it. */
import { isCalled } from '#backend/rules/names.ts';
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

/** `what` is what they choose, such as a status, and `field` what the call has it as, when somebody could mean another one. */
export function choose<Of extends Choice>(choices: readonly Of[], text: string, what: string, field?: string): Of {
  const found = choices.find(({ id }) => id === text) ?? choices.find((one) => isCalled(text, one));
  if (found) return found;
  const names = joined(choices.map(({ name }) => name));
  throw new Refused(`${text} is not ${what}${names === '' ? ' (none available)' : `. Use ${names}`}`, field);
}

/** The one of these paths that somebody means, who can also name only its end as long as no other ends like it. */
export function pathCalled(paths: readonly string[], text: string): string | undefined {
  const all = new Set(paths);
  const found = all.has(text) ? [text] : [...all].filter((one) => one.endsWith(`/${text}`));
  if (found.length > 1) throw new Refused([`${text} matches ${found.length} files:`, ...found].join('\n'));
  return found[0];
}

/** The same for the files of an asset, which are named from its folder or from that of the project. */
export function ownPathCalled(paths: readonly string[], folder: string, text: string): string | undefined {
  const start = folder === '' ? '' : `${folder}/`;
  return pathCalled(paths, text.startsWith(start) ? text.slice(start.length) : text);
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
  if (!fits(property, saved)) throw new Refused(`${name} requires a ${kind}, not ${value}`);
  return saved;
}
