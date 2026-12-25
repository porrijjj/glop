/** What records can be filtered, grouped and sorted by. Areas and the project declare it, and here it comes together. */
import type { Category } from '#backend/rules/category.ts';
import { definitions } from '#backend/rules/definitions.ts';

/** One value a property with a fixed list can have. */
export interface Choice {
  readonly id: string;
  readonly name: string;
  readonly about?: string;
  readonly tone?: 'plain' | 'blue' | 'green' | 'red';
  readonly hollow?: boolean;
  readonly category?: Category;
  /** Nobody gives it to a record, so it is only there while a record has it. */
  readonly onlyUsed?: true;
  /** The asset types it goes with. Without them it goes with any. */
  readonly types?: readonly string[];
}

export interface Property {
  readonly id: string;
  readonly name: string;
  readonly kind: 'text' | 'number' | 'share' | 'date' | 'date-time' | 'choice' | 'link';
  /** What a tag group is for. */
  readonly about?: string;
  /** What all of its pills have. In the whole project each group of pills has both, see `pills.ts`. */
  readonly icon?: string;
  readonly color?: string;
  readonly names?: boolean;
  readonly none?: string;
  /** In order. One without them has whatever its records say. */
  readonly choices?: readonly Choice[];
  /** The type of record that each of its choices is. */
  readonly from?: string;
  /** Each of its choices is a user, or a name of somebody else. */
  readonly who?: true;
}

/** Whoever declares a property: an area by its ID, or glop and the project with an empty name. */
type Owner = string;

const sameName = (name: string) => name.toLowerCase();

/**
 * The IDs of properties and choices in the whole project. Two areas can use one name for the same thing and different IDs
 * for it, or one ID for different things. The same name is the same thing here, and gets the ID of whoever came first.
 */
export class Ids {
  readonly #byName = new Map<string, string>();
  readonly #byOwn = new Map<string, string>();
  readonly #taken = new Set<string>();

  #give(place: string, owner: Owner, own: string, name: string): string {
    const isTaken = this.#taken.has(`${place}/${own}`);
    const id = this.#byName.get(`${place}/${name}`) ?? (isTaken ? `${owner}.${own}` : own);
    this.#byName.set(`${place}/${name}`, id);
    this.#byOwn.set(`${owner}/${place}/${own}`, id);
    this.#taken.add(`${place}/${id}`);
    return id;
  }

  /** The same property with the IDs it has in the project. The asset types of an area have to come before what goes with them. */
  in(owner: Owner, property: Property): Property {
    const id = this.#give('', owner, property.id, `${property.kind}/${sameName(property.name)}`);
    const { choices } = property;
    if (!choices) return { ...property, id };
    return {
      ...property,
      id,
      // One name can count as two things, such as a status that means done here and in progress there
      choices: choices.map((choice) =>
        Object.assign({}, choice, {
          id: this.#give(id, owner, choice.id, `${sameName(choice.name)}/${choice.category ?? ''}`),
          ...(choice.types && { types: choice.types.map((type) => this.choice(owner, 'asset-type', type)) }),
        }),
      ),
    };
  }

  /** What a property or a choice of it is called in the project. One nobody declared stays as it is. */
  property = (owner: Owner, own: string): string => this.#byOwn.get(`${owner}//${own}`) ?? own;
  choice = (owner: Owner, property: string, own: string): string =>
    this.#byOwn.get(`${owner}/${this.property(owner, property)}/${own}`) ?? own;
}

/**
 * Where a choice belongs among those already there. A status that only some have stands after those that look like it. A red
 * one says that something is wrong, whatever it counts as, so it stays after the one before it in its own list.
 */
function placeFor(choice: Choice, before: string | undefined, among: readonly Choice[]): number {
  if (choice.category === undefined) return among.length;
  const isLike = (other: Choice) =>
    choice.tone === 'red' ? other.id === before : other.tone === choice.tone && other.category === choice.category;
  const last = among.findLastIndex(isLike);
  return last < 0 ? among.length : last + 1;
}

function joined(one: Property, second: Property): Property {
  const [icon, color, about] = [one.icon ?? second.icon, one.color ?? second.color, one.about ?? second.about];
  const first = {
    ...one,
    ...(about !== undefined && { about }),
    ...(icon !== undefined && { icon }),
    ...(color !== undefined && { color }),
  };
  if (!first.choices || !second.choices) return first;
  const choices = [...first.choices];
  let before: string | undefined;
  for (const choice of second.choices) {
    const at = choices.findIndex((other) => other.id === choice.id);
    const had = choices[at];
    if (had) {
      const { types: _, ...rest } = had;
      const types = had.types && choice.types && [...new Set([...had.types, ...choice.types])];
      choices[at] = types ? { ...rest, types } : rest;
    } else choices.splice(placeFor(choice, before, choices), 0, choice);
    before = choice.id;
  }
  return { ...first, choices };
}

/** Its name, what a record is and where it stands come first, then its area. Its dates come last. */
const PLACES: Readonly<Record<string, number>> = { name: 0, type: 0, status: 1, area: 2, at: 4, created: 4 };
const placeOf = ({ id }: Property) => PLACES[id] ?? 3;

/** Several lists of properties as one. */
export function together(lists: readonly (readonly Property[])[]): Property[] {
  const all = new Map<string, Property>();
  for (const property of lists.flat()) {
    const known = all.get(property.id);
    all.set(property.id, known ? joined(known, property) : property);
  }
  return [...all.values()].toSorted((a, b) => placeOf(a) - placeOf(b));
}

const ENDS: Readonly<Record<string, number>> = { progress: 1, 'open-work': 1, comments: 1, at: 2, created: 2 };
const endOf = ({ id }: Property) => ENDS[id] ?? 0;

/** What glop counts comes after everything else, whichever list had it first, and then the dates. */
export const countedLast = (all: readonly Property[]) => all.toSorted((a, b) => endOf(a) - endOf(b));

const FIRST = ['type', 'status', 'status-category', 'epic'];
const LAST = ['at', 'created'];

type Calculated = (typeof definitions.calculated)[number];

/** A calculated property without what only glop itself has to know about it. */
function calculated(property: Calculated): Property {
  const { id, name, kind, names, none, how } = property;
  const parent = definitions.parents.find((way) => how === 'parents' && way.id === id)?.parent;
  const choices =
    how === 'type' ? definitions.types.map((type) => ({ id: type.id, name: type.name })) : property.choices;
  return {
    id,
    name,
    kind,
    ...(names && { names }),
    ...(none !== undefined && { none }),
    ...(choices && { choices }),
    ...(parent !== undefined && { from: parent }),
    ...(how === 'who' && { who: true }),
  };
}

/** The properties of some types of record, with those that are worked out for them. */
export function withCalculated(own: readonly Property[], types: readonly string[]): Property[] {
  const isFor = (property: Calculated) => !property.for || types.some((type) => type in (property.for ?? {}));
  const all = [...own, ...definitions.calculated.filter(isFor).map(calculated)];
  const isNamed = (ids: readonly string[]) => (property: Property) => ids.includes(property.id);
  return [
    ...FIRST.flatMap((id) => all.filter(isNamed([id]))),
    ...all.filter((property) => !isNamed([...FIRST, ...LAST])(property)),
    ...all.filter(isNamed(LAST)),
  ];
}
