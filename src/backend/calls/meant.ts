/** Finds what somebody means by the names they filter, group and sort by. The page has their IDs already. */
import { meant as choicesMeant } from '#backend/rules/filters.ts';
import type { Filters, Gathered } from '#backend/cache/gathered.ts';
import { Refused } from '#backend/cache/refused.ts';
import { instead as insteadOf } from '#backend/rules/lists.ts';
import { isCalled } from '#backend/rules/names.ts';
import { allBrought } from '#backend/rules/whole-ids.ts';
import { isFilter, isOfUsers, ME, type Property, userIn, withUser } from '#backend/cache/properties.ts';
import { recordIn } from '#calls/shapes/record-link.ts';
import type { Me } from './agent.ts';
import { noneOf } from './none.ts';

interface Asked {
  readonly filters?: Filters | undefined;
  readonly not?: Filters | undefined;
  readonly group?: string | undefined;
  readonly sort?: string | undefined;
}
interface Named {
  readonly id: string;
  readonly name: string;
}

const NONE = { id: 'none', name: 'none' };

/** More would not help anybody to choose. */
const MOST = 20;

/** What somebody can name instead. */
export const instead = (all: readonly Named[]) =>
  insteadOf(
    all.map(({ name }) => name),
    MOST,
  );

/**
 * An exact ID wins. Somebody can leave out which extension brings it. What several are called is refused with their IDs, so
 * nobody gets another one than they mean.
 */
export function calledIn<Of extends Named>(all: readonly Of[], called: string): Of | undefined {
  const found = new Map(allBrought(all, recordIn(called)).map((one) => [one.id, one]));
  if (found.size < 2) return found.values().next().value;
  const ids = [...found.keys()];
  const more = ids.length > MOST ? `, and ${ids.length - MOST} more` : '';
  throw new Refused(
    `${called} matches ${ids.length} results. Specify one by ID: ${ids.slice(0, MOST).join(', ')}${more}`,
  );
}

type Value = string | number;
/** Nothing, as people type it. Beside another value it is only a word, which a property then takes or refuses. */
const NOTHING = 'none';

/**
 * What somebody says for each property. They can mix its short name, its whole one and the one that is shown, and that counts
 * as if they had said all of it under the first.
 */
export const together = <Of extends Value | readonly Value[] | null>(
  said: Iterable<readonly [called: string, value: Of]>,
  all: readonly Named[],
): (readonly [called: string, value: Of | Value[]])[] =>
  Array.from(
    Map.groupBy(said, ([called]) => calledIn(all, called)?.id ?? called),
    ([id, each]) => {
      const [[called, value] = [id, []], ...more] = each;
      return [called, more.length === 0 ? value : each.flatMap(([, one]): readonly Value[] => [one ?? NOTHING].flat())];
    },
  );

/** Collects what means nothing here, in a sentence each. */
export class Meaning {
  readonly ignored: string[] = [];
  readonly #gathered: Gathered;
  readonly #me: Me;

  constructor(gathered: Gathered, me: Me) {
    this.#gathered = gathered;
    this.#me = me;
  }

  /** Whoever asks can only be looked for when somebody knows who that is. */
  #refuseNobody(filters: readonly Filters[]): void {
    const isAsked = filters.some((all) =>
      Array.from(all).some(([id, choices]) => {
        const property = this.#gathered.property(id);
        return property !== undefined && isOfUsers(property) && choices.some((one) => userIn(property, one) === ME.id);
      }),
    );
    if (isAsked && this.#me.why !== undefined) this.ignored.push(this.#me.why);
  }

  /** The ID of a choice. An empty one is for having none. Several can go by one name, such as those that are open. */
  #choice(property: Property, called: string): string {
    if (called === '') return called;
    if (property.kind === 'reaction') return this.#reaction(property, called);
    if (isOfUsers(property) && isCalled(called, ME)) return ME.id;
    const options = this.#gathered.options(property);
    const found = calledIn(options, called) ?? calledIn(this.#gathered.unused(property), called);
    if (found) return found.id;
    if ([NONE, { id: '', name: noneOf(property) }].some((none) => isCalled(called, none))) return '';
    if (choicesMeant(property.id, [called])[0] === called)
      this.ignored.push(`${called} is not a value of ${property.name}${instead(options)}`);
    return called;
  }

  /** A user, an emoji or both. */
  #reaction(property: Property, called: string): string {
    if ([NONE, { id: '', name: noneOf(property) }].some((none) => isCalled(called, none))) return '';
    const users = [...this.#gathered.options(property), ...this.#gathered.unused(property)].filter(
      ({ item }) => item !== undefined,
    );
    return withUser(property, called, (by) => {
      if (isCalled(by, ME)) return ME.id;
      const found = calledIn(users, by) ?? this.#gathered.options(property).find(({ id }) => id === by);
      if (!found) this.ignored.push(`${by} is not a user or an emoji${instead(users)}`);
      return found?.id ?? by;
    });
  }

  #filters(filters: Filters): Filters {
    const { properties } = this.#gathered.collection;
    const all = properties.filter(isFilter);
    const own = together(filters, all).map(([called, said]): [string, string[]] => {
      const choices = said.map(String);
      const property = calledIn(all, called);
      if (property) return [property.id, choices.map((choice) => this.#choice(property, choice))];
      this.ignored.push(`Cannot filter by ${called}${instead(this.#gathered.offers())}`);
      return [called, choices];
    });
    return new Map(own);
  }

  /** A filter that can't fit the others is let go as a whole, so what it says is nowhere. */
  #letGo(filters: Filters, not: Filters): void {
    if (this.ignored.length > 0) return;
    const kept = this.#gathered.fitting({ filters, not }).filters;
    for (const [id, choices] of filters) {
      const property = this.#gathered.property(id);
      if (kept.has(id) || !property || choices.length === 0) continue;
      const names = this.#gathered.options(property).filter((option) => choices.includes(option.id));
      const said = names.length === 0 ? 'none' : names.map(({ name }) => name).join(' or ');
      this.ignored.push(`No matching records have ${property.name} set to ${said}`);
    }
  }

  #group(called: string): string {
    const { properties } = this.#gathered.collection;
    const all = [NONE, ...properties.filter(({ kind }) => kind === 'choice')];
    const found = calledIn(all, called);
    if (!found) this.ignored.push(`Cannot group by ${called}${instead(this.#gathered.offers())}`);
    return found?.id ?? called;
  }

  #sort(called: string): string {
    const { order, properties } = this.#gathered.collection;
    const found = calledIn([order, ...properties], called);
    if (found && this.#gathered.isSortable(found)) return found.id;
    this.ignored.push(`Cannot sort by ${called}${instead(this.#gathered.sortable())}`);
    return called;
  }

  /** The same with IDs, as far as anything goes by these names. */
  of({ filters, not, group, sort }: Asked): Asked {
    const own = filters && this.#filters(filters);
    const refused = not && this.#filters(not);
    if (own) this.#letGo(own, refused ?? new Map());
    const { filter, not: without, picked } = this.#gathered.tab;
    const starts = own ? [own] : [picked.filters, picked.not];
    this.#refuseNobody([filter, without, ...starts, refused ?? new Map()]);
    return {
      filters: own,
      not: refused,
      group: group === undefined ? group : this.#group(group),
      sort: sort === undefined ? sort : this.#sort(sort),
    };
  }
}
