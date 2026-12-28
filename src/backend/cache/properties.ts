/** What records can be filtered, grouped and sorted by. Extensions and the project declare it, and here it comes together. */
import type { Drawing } from '#backend/files/drawn.ts';
import { placed } from '#backend/files/entries.ts';
import type { Category } from '#backend/rules/category.ts';
import { standings } from '#backend/rules/definitions.ts';
import { pairIn, pairText } from '#backend/rules/reactions.ts';
import { extensionOf, isWhole, ownId, wholeId } from '#backend/rules/whole-ids.ts';
import type { IconName } from '#calls/shapes/icons.ts';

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
  readonly kind: 'text' | 'number' | 'share' | 'date' | 'date-time' | 'choice' | 'link' | 'reaction';
  /** What a tag group is for. */
  readonly about?: string;
  /** What all of its pills have. In the whole project each group of pills has both, see `pills.ts`. */
  readonly icon?: IconName;
  readonly color?: string;
  readonly names?: boolean;
  /** What having none is called, when that isn't No and its name. */
  readonly none?: string;
  /** In order. One without them has whatever its records say. */
  readonly choices?: readonly Choice[];
  /** The type of record that each of its choices is. */
  readonly from?: string;
  /** The types of records that it can name, when what records say are all choices there are. */
  readonly of?: readonly string[];
  /** Each of its choices is a user, or a name of somebody else. Of a reaction it is with an emoji. */
  readonly who?: true;
  /** The property of the record that each thing in the list happened to, which says it there. */
  readonly ofRecord?: string;
  /** The property it wants to stand right after or before, for one that an extension brings. */
  readonly after?: string;
  readonly before?: string;
  /** What draws its values, when an extension does. */
  readonly drawing?: Drawing;
}

/** Whether its choices are statuses, each a dot and a name. What a status counts as is only words. */
export const isStatus = ({ names, choices = [] }: Property): boolean =>
  names !== true && choices.some(({ tone }) => tone !== undefined);

/** Whether it says where a record itself stands. */
export const isStanding = ({ id }: Property): boolean => standings.has(id);

/** Which statuses are over and which are open. It says less than the status, so it is only a heading over them. */
export const CATEGORY = 'status-category';

/** Whoever asks, in every filter for a user. It is never an ID, since those are longer and have no vowels. */
export const ME = { id: 'me', name: 'Me' } as const;

/** Whether its values are users, so one of them can be whoever asks. */
export const isOfUsers = ({ from, who }: Property): boolean => from === 'user' || who === true;

/** Whether one can filter by it. A menu only offers those with choices, since nothing lists what anybody can react with. */
export const isFilter = ({ kind }: Property): boolean => kind === 'choice' || kind === 'reaction';

/** The user in a choice, if there is one. */
export const userIn = ({ kind }: Property, choice: string): string | undefined =>
  kind === 'reaction' ? pairIn(choice).by : choice;

/** The same choice with the ID of the user in it, if there is one. */
export function withUser({ kind }: Property, choice: string, idOf: (called: string) => string): string {
  if (kind !== 'reaction') return idOf(choice);
  const { by, ...rest } = pairIn(choice);
  return pairText({ ...rest, ...(by !== undefined && { by: idOf(by) }) });
}

/** Whoever declares a property: an extension by its ID, or Glopper and the project with an empty name. */
type Owner = string;

export const sameName = (name: string) => name.toLowerCase();

/** What has one ID in the project, with what each of its owners calls it. */
interface Same {
  readonly id: string;
  readonly by: Map<Owner, string>;
}

/** What the project adds to an asset stands beside what Glopper and its extension have, so there it needs the same ID too. */
const isShared = ({ id, by }: Same, place: string, own: string) => id === own || place !== '' || !by.has('');

/**
 * The IDs of properties and choices in the whole project. Two extensions can use one name for the same thing and different
 * IDs for it, or one ID for different things. No record has something of both, so the same name is the same thing here, and
 * gets the ID of whoever came first. What one owner has two IDs for stays two things, whatever their names are.
 * Only an asset type always has its whole ID, since an asset is of one type and never of one with the same name.
 */
export class Ids {
  readonly #named = new Map<string, Same[]>();
  readonly #byOwn = new Map<string, string>();
  readonly #taken = new Set<string>();

  #give(place: string, owner: Owner, own: string, name: string): string {
    const all = this.#named.get(`${place}/${name}`) ?? [];
    const free = all.filter((one) => !one.by.has(owner) && isShared(one, place, own));
    const known = all.find(({ by }) => by.get(owner) === own) ?? free.find(({ id }) => id === own) ?? free[0];
    const isTaken = this.#taken.has(`${place}/${own}`);
    const same = known ?? { id: isTaken ? wholeId(owner, own) : own, by: new Map() };
    same.by.set(owner, own);
    if (!known) this.#named.set(`${place}/${name}`, [...all, same]);
    this.#byOwn.set(`${owner}/${place}/${own}`, same.id);
    this.#taken.add(`${place}/${same.id}`);
    return same.id;
  }

  /** For one list. A whole ID stays, and one that is known by the same name goes first, so no other with that name takes it. */
  #giveAll(place: string, owner: Owner, rows: readonly { readonly id: string; readonly name: string }[]): string[] {
    const isKnown = ({ id, name }: (typeof rows)[number]) =>
      !isWhole(id) && this.#named.get(`${place}/${name}`)?.some((one) => one.id === id) === true;
    for (const { id, name } of rows.filter(isKnown)) this.#give(place, owner, id, name);
    return rows.map(({ id, name }) => (isWhole(id) ? id : this.#give(place, owner, id, name)));
  }

  /** The same properties with the IDs they have in the project. */
  in(owner: Owner, properties: readonly Property[]): Property[] {
    for (const { id } of properties.filter((one) => isWhole(one.id))) {
      this.#byOwn.set(`${extensionOf(id)}//${ownId(id)}`, id);
      this.#taken.add(`/${id}`);
    }
    const ids = this.#giveAll(
      '',
      owner,
      properties.map(({ id, kind, name }) => ({ id, name: `${kind}/${sameName(name)}` })),
    );
    return properties.map((property, i) => {
      const id = ids[i] ?? property.id;
      const { choices } = property;
      return { ...property, id, ...(choices && { choices: this.#choicesIn(id, owner, choices) }) };
    });
  }

  #choicesIn(property: string, owner: Owner, choices: readonly Choice[]): Choice[] {
    // One name can count as two things, such as a status that means done here and in progress there
    const named = choices.map(({ id, name, category }) => ({ id, name: `${sameName(name)}/${category ?? ''}` }));
    const ids = this.#giveAll(property, owner, named);
    return choices.map((choice, i) => ({
      ...choice,
      id: ids[i] ?? choice.id,
      ...(choice.types && { types: choice.types.map((type) => wholeId(owner, type)) }),
    }));
  }

  /** What a property or a choice of it is called in the project. One nobody declared stays as it is. */
  property = (owner: Owner, own: string): string =>
    isWhole(own) ? this.property(extensionOf(own), ownId(own)) : (this.#byOwn.get(`${owner}//${own}`) ?? own);
  choice = (owner: Owner, property: string, own: string): string => {
    const id = this.property(owner, property);
    const said = isWhole(own) ? own : `${owner}/${own}`;
    return this.#byOwn.get(`${extensionOf(said)}/${id}/${ownId(said)}`) ?? own;
  };
  /** One whose name only its owner knows, so it must not look like that of somebody else. */
  plain = (owner: Owner, property: string, own: string): string =>
    this.#taken.has(`${this.property(owner, property)}/${own}`) ? wholeId(owner, own) : own;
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

/** Its name, what a record is and where it stands come first. Its dates come last. */
const PLACES: Readonly<Record<string, number>> = {
  name: 0,
  type: 0,
  status: 1,
  'user-status': 1,
  at: 5,
  created: 5,
  when: 5,
};
const COUNTED: ReadonlySet<string> = new Set(['progress', 'open-work', 'comments']);
const placeOf = ({ id }: Property) => PLACES[id] ?? 3;
/** One that names another stands beside that. */
const inOrder = (all: readonly Property[], place = placeOf) => placed(all.toSorted((a, b) => place(a) - place(b)));

/** Several lists of properties as one. */
export function together(lists: readonly (readonly Property[])[]): Property[] {
  const all = new Map<string, Property>();
  for (const property of lists.flat()) {
    const known = all.get(property.id);
    all.set(property.id, known ? joined(known, property) : property);
  }
  return inOrder([...all.values()]);
}

/** What Glopper counts comes after everything else, whichever list had it first, and only the dates after that. */
export const countedLast = (all: readonly Property[]) => {
  const place = (property: Property) => (COUNTED.has(property.id) ? 4 : placeOf(property));
  return inOrder(all, place);
};
