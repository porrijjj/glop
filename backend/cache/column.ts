/** One property of all items, in memory. */
import type { Fact } from './database.ts';
import { ranked } from './order.ts';

type Numbers = number | readonly number[] | undefined;

/** Every value has a number here, and stands only once. It keeps its number when no item has it any more. */
export class Column {
  readonly values: Fact[] = [];
  readonly #numbers = new Map<Fact, number>();
  readonly #of: Numbers[] = [];
  /** How often each value is said, by its number. */
  readonly #uses: number[] = [];
  #ranks: readonly number[] | undefined;

  /** The number of a value, if anything ever said it. */
  number = (value: Fact): number | undefined => this.#numbers.get(value);

  /** The numbers of all that an item says, or its only one. */
  of = (item: number): Numbers => this.#of[item];

  first(item: number): number | undefined {
    const own = this.#of[item];
    return typeof own === 'object' ? own[0] : own;
  }

  /** All values of an item, in order. */
  valuesOf(item: number): Fact[] {
    const own = this.#of[item];
    const all = typeof own === 'object' ? own : own === undefined ? [] : [own];
    return all.flatMap((number) => this.values[number] ?? []);
  }

  /** Every value that some item has, with its number. */
  used(): [number, Fact][] {
    return Array.from(this.values.entries()).filter(([number]) => (this.#uses[number] ?? 0) > 0);
  }

  /** Where each value stands among all of them, by its number. Two texts that read the same stand in the same place. */
  get ranks(): readonly number[] {
    this.#ranks ??= ranked(this.values);
    return this.#ranks;
  }

  add(item: number, value: Fact): void {
    let number = this.#numbers.get(value);
    if (number === undefined) {
      number = this.values.push(value) - 1;
      this.#ranks = undefined;
      this.#numbers.set(value, number);
    }
    this.#uses[number] = (this.#uses[number] ?? 0) + 1;
    const own = this.#of[item];
    this.#of[item] = own === undefined ? number : [...(typeof own === 'object' ? own : [own]), number];
  }

  forget(item: number): void {
    for (const number of [this.#of[item] ?? []].flat()) this.#uses[number] = (this.#uses[number] ?? 0) - 1;
    this.#of[item] = undefined;
  }
}
