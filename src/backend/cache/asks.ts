/** What filters ask of each thing in a list, and what they mean for whoever asks. */
import { meant } from '#backend/rules/filters.ts';
import type { Collection } from './collection.ts';
import type { Column } from './column.ts';
import type { Filters } from './gathered.ts';
import { isOfUsers, isSubtype, ME, type Property, withUser } from './properties.ts';
import { every, has, type Test } from './scope.ts';
import { type Picks, type Tab, typesLeft } from './tabs.ts';

interface Around {
  readonly tab: Tab;
  readonly collection: Pick<Collection, 'properties'>;
  readonly property: (id: string) => Property | undefined;
  readonly column: (id: string) => Column;
  /** The ID of whoever asks, if anybody knows. */
  readonly me: string | undefined;
  /** What stands inside others, such as replies in a comment. */
  readonly within: ReadonlyMap<number, readonly number[]>;
}

export class Asks {
  readonly #around: Around;
  /** What the tab asks of one item by itself. */
  readonly #ofTab: Test;
  /** The IDs of the properties that say which kind of its type a record is. */
  readonly #subtypes: readonly string[];

  constructor(around: Around) {
    this.#around = around;
    this.#subtypes = around.collection.properties.filter(isSubtype).map(({ id }) => id);
    this.#ofTab = every([...this.having(around.tab.filter), ...this.lacking(around.tab.not)]);
  }

  /** The choices a filter names, as the records say them. Whoever asks and their own name are one user. */
  meant = (property: string, choices: readonly string[]): string[] => {
    const { me } = this.#around;
    const own = this.#around.property(property);
    const all = meant(property, choices);
    if (!own || !isOfUsers(own)) return all;
    return all.map((choice) => withUser(own, choice, (called) => (called === ME.id ? (me ?? called) : called)));
  };

  /** Those of some types of records that the tab leaves. */
  typesOf = (all: readonly string[]): readonly string[] => typesLeft(this.#around.tab, all);

  /** Whether it has one of these choices itself. */
  has = (property: string, choices: readonly string[]): Test =>
    has(this.#around.column(property), this.meant(property, choices));

  /** The subtypes that these ask for, and those that they refuse. */
  #subtypesIn({ filters, not }: Picks) {
    const named = (all: Filters) => this.#subtypes.flatMap((id) => all.get(id) ?? []);
    return { only: named(filters), refused: named(not) };
  }

  /** Whether a choice that goes with these subtypes goes with one that the filters leave. */
  goesWith(types: readonly string[] | undefined, picks: Picks): boolean {
    if (!types) return true;
    const { only, refused } = this.#subtypesIn(picks);
    return types.some((type) => (only.length === 0 || only.includes(type)) && !refused.includes(type));
  }

  /** Whether it is of a subtype that these leave. */
  ofSubtypes(picks: Picks): Test {
    const isOf = (kinds: readonly string[]): Test => {
      const tests = this.#subtypes.map((id) => this.has(id, kinds));
      return (item) => tests.some((isOne) => isOne(item));
    };
    const { only, refused } = this.#subtypesIn(picks);
    const [isWanted, isRefused] = [isOf(only), isOf(refused)];
    return (item) => (only.length === 0 || isWanted(item)) && !isRefused(item);
  }

  /** A test for each filter. */
  having = (filters: Filters): Test[] => Array.from(filters, ([property, choices]) => this.has(property, choices));
  lacking = (filters: Filters): Test[] => this.having(filters).map((isOne) => (item) => !isOne(item));

  /**
   * Whether something is all that the tab and these tests ask for. Where replies stand inside their comment, that one has to
   * be all of it by itself, or one of them, so no two of them are ever found as if they were one.
   */
  found(tests: readonly Test[] = []): Test {
    const { within } = this.#around;
    const isFound = every([this.#ofTab, ...tests]);
    return within.size === 0 ? isFound : (item) => isFound(item) || (within.get(item)?.some(isFound) ?? false);
  }
}
