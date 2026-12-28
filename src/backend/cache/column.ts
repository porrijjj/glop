/** One property of all items, in memory. */
import type { Fact } from './database.ts';
import { NOTHING, Numbers } from './numbers.ts';
import { ranked } from './order.ts';

type Said = number | readonly number[] | undefined;

/** Instead of a number, for an item that says several things. */
const SEVERAL = -2;

/** Every value has a number here, and stands only once. It keeps its number when no item has it any more. */
export class Column {
  readonly values: Fact[] = [];
  readonly #numbers = new Map<Fact, number>();
  readonly #of: Numbers;
  readonly #several = new Map<number, readonly number[]>();
  /** How often each value is said, by its number. */
  readonly #uses: number[] = [];
  readonly #rooms: number[] = [];
  #ranks: readonly number[] | undefined;

  constructor(numbers = new Numbers()) {
    this.#of = numbers;
  }

  /** The number of a value, if anything ever said it. */
  number = (value: Fact): number | undefined => this.#numbers.get(value);

  /** The numbers of all that an item says, or its only one. */
  of = (item: number): Said => {
    const own = this.#of.get(item);
    return own >= 0 ? own : this.#several.get(item);
  };

  first(item: number): number | undefined {
    const own = this.of(item);
    return typeof own === 'object' ? own[0] : own;
  }

  /** All values of an item, in order. */
  valuesOf = (item: number): Fact[] => [this.of(item) ?? []].flat().flatMap((number) => this.values[number] ?? []);

  /** Every value that some item has, with its number. */
  used(): [number, Fact][] {
    return Array.from(this.values.entries()).filter(([number]) => (this.#uses[number] ?? 0) > 0);
  }

  /** Where each value stands among all of them, by its number. Two texts that read the same stand in the same place. */
  get ranks(): readonly number[] {
    this.#ranks ??= ranked(this.values);
    return this.#ranks;
  }

  /** How much room each value takes, by its number. It is kept, so `measure` has to be the same each time. */
  rooms(measure: (value: Fact) => number): readonly number[] {
    for (let number = this.#rooms.length; number < this.values.length; number += 1)
      this.#rooms.push(measure(this.values[number] ?? ''));
    return this.#rooms;
  }

  /** Which of some items has the values that take the most room together. */
  widest(items: Int32Array, rooms: readonly number[]): number | undefined {
    const together = (item: number) =>
      (this.#several.get(item) ?? []).reduce((sum, number) => sum + (rooms[number] ?? 0), 0);
    return this.#of.widest(items, (number, item) => (number === SEVERAL ? together(item) : (rooms[number] ?? 0)));
  }

  add(item: number, value: Fact): void {
    let number = this.#numbers.get(value);
    if (number === undefined) {
      number = this.values.push(value) - 1;
      this.#ranks = undefined;
      this.#numbers.set(value, number);
    }
    this.#uses[number] = (this.#uses[number] ?? 0) + 1;
    const own = this.of(item);
    this.#of.set(item, own === undefined ? number : SEVERAL);
    if (own !== undefined) this.#several.set(item, [...(typeof own === 'object' ? own : [own]), number]);
  }

  forget(item: number): void {
    for (const number of [this.of(item) ?? []].flat()) this.#uses[number] = (this.#uses[number] ?? 0) - 1;
    this.#of.set(item, NOTHING);
    this.#several.delete(item);
  }
}
