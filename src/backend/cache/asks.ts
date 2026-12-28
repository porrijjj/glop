/** What filters ask of each thing in a list, and what they mean for whoever asks. */
import { subtypes } from '#backend/rules/definitions.ts';
import { meant } from '#backend/rules/filters.ts';
import type { Column } from './column.ts';
import type { Filters } from './gathered.ts';
import { isOfUsers, ME, type Property, withUser } from './properties.ts';
import { every, has, type Test } from './scope.ts';
import { type Tab, typesLeft } from './tabs.ts';

interface Around {
  readonly tab: Tab;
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

  constructor(around: Around) {
    this.#around = around;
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

  /** Whether it is of one of these subtypes, such as an asset type, or of any when there are none, and of none of the refused. */
  ofSubtypes(only: readonly string[], refused: readonly string[]): Test {
    const isOf = (kinds: readonly string[]): Test => {
      const tests = Array.from(subtypes, (id) => this.has(id, kinds));
      return (item) => tests.some((isOne) => isOne(item));
    };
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
