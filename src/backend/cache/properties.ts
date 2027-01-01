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
  /** The types it goes with. Without them it goes with any. */
  readonly types?: readonly string[];
}

export interface Property {
  readonly id: string;
  readonly name: string;
  readonly kind: 'text' | 'number' | 'share' | 'date' | 'date-time' | 'choice' | 'link' | 'reaction';
  /** What it is for. */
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
  /** Records nest under the one that they name here. */
  readonly nests?: true;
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
  /** Only an open record shows it, and no card and no table. */
  readonly detailsOnly?: true;
  /** It says which kind of its type a record is. */
  readonly subtype?: true;
}

/** Whether its choices are statuses, each a dot and a name. What a status counts as is only words. */
export const isStatus = ({ names, choices = [] }: Property): boolean =>
  names !== true && choices.some(({ tone }) => tone !== undefined);

/** Whether it says where a record itself stands. */
export const isStanding = ({ id }: Property): boolean => standings.has(id);

/** Whether it says which kind of its type a record is. */
export const isSubtype = ({ subtype }: Pick<Property, 'subtype'>): boolean => subtype === true;

/** Which statuses are over and which are open. It says less than the status, so it is only a heading over them. */
export const CATEGORY = 'status-category';

/** A record has places of its own for these, as it has for its status. The status category says nothing more than that. */
export const isElsewhere = ({ id }: Property): boolean => ['name', 'type', CATEGORY].includes(id);

/** Whoever asks, in every filter for a user. It is never an ID, since those are longer and have no vowels. */
export const ME = { id: 'me', name: 'Me' } as const;

/** Whether its values are users, so one of them can be whoever asks. */
export const isOfUsers = ({ from, who }: Property): boolean => from === 'user' || who === true;

/** Whether it is of a kind that a card has room for. */
export const isForCards = (one: Property): boolean =>
  ['date', 'choice', 'share'].includes(one.kind) && (one.names !== true || isOfUsers(one));

/** Whether only a table has room for it: numbers, which are there to compare, and records, links, moments and plain words. */
export const isForTables = (one: Property): boolean =>
  ['number', 'date-time', 'link', 'choice'].includes(one.kind) && !isForCards(one) && !isElsewhere(one);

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

/** Whoever declares a choice: an extension by its ID, or Glopper and the project with an empty name. */
type Owner = string;

export const sameName = (name: string) => name.toLowerCase();

/** What has one ID in the project, with what each of its owners calls it. */
interface Same {
  readonly id: string;
  readonly by: Map<Owner, string>;
}

/**
 * The IDs of stages and statuses in the whole project. Two extensions can use one name for the same thing and different IDs
 * for it, or one ID for different things. No record has something of both, so the same name is the same thing here, and gets
 * the ID of whoever came first. What one owner has two IDs for stays two things, whatever their names are.
 * Everything else already has an ID that says whose it is.
 */
export class Ids {
  readonly #named = new Map<string, Same[]>();
  readonly #byOwn = new Map<string, string>();
  readonly #taken = new Set<string>();

  #give(property: string, owner: Owner, own: string, name: string): string {
    const all = this.#named.get(`${property}/${name}`) ?? [];
    const free = all.filter((one) => !one.by.has(owner));
    const known = all.find(({ by }) => by.get(owner) === own) ?? free.find(({ id }) => id === own) ?? free[0];
    const isTaken = this.#taken.has(`${property}/${own}`);
    const same = known ?? { id: isTaken ? wholeId(owner, own) : own, by: new Map() };
    same.by.set(owner, own);
    if (!known) this.#named.set(`${property}/${name}`, [...all, same]);
    this.#byOwn.set(`${owner}/${property}/${own}`, same.id);
    this.#taken.add(`${property}/${same.id}`);
    return same.id;
  }

  /** The same property with the IDs that its choices have in the project. */
  in(owner: Owner, { choices = [], ...property }: Property): Property {
    // One name can count as two things, such as a status that means done here and in progress there
    const named = choices.map(({ id, name, category }) => ({ id, name: `${sameName(name)}/${category ?? ''}` }));
    // One that is known by the same name goes first, so no other with that name takes its ID
    const isKnown = ({ id, name }: (typeof named)[number]) =>
      this.#named.get(`${property.id}/${name}`)?.some((one) => one.id === id) === true;
    for (const { id, name } of named.filter(isKnown)) this.#give(property.id, owner, id, name);
    const ids = named.map(({ id, name }) => this.#give(property.id, owner, id, name));
    return {
      ...property,
      choices: choices.map((choice, i) => ({
        ...choice,
        id: ids[i] ?? choice.id,
        ...(choice.types && { types: choice.types.map((type) => wholeId(owner, type)) }),
      })),
    };
  }

  /** What a choice is called in the project. One nobody declared stays as it is. */
  choice = (owner: Owner, property: string, own: string): string => {
    const said = isWhole(own) ? own : `${owner}/${own}`;
    return this.#byOwn.get(`${extensionOf(said)}/${property}/${ownId(said)}`) ?? own;
  };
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
