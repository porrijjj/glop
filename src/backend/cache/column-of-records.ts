import { Column } from './column.ts';
import type { Fact } from './database.ts';
import { NOTHING } from './numbers.ts';

/** What the records say that others are about, as if those said it. It has nothing of its own, so it is never old. */
export class ColumnOfRecords extends Column {
  override readonly values: Fact[];
  override readonly number: Column['number'];
  override readonly of: Column['of'];
  readonly #records: Column;

  /** `recordOf` finds the record that an item is about. */
  constructor(records: Column, recordOf: (item: number) => number | undefined) {
    super();
    this.#records = records;
    this.values = records.values;
    this.number = records.number;
    this.of = (item) => records.of(recordOf(item) ?? NOTHING);
  }

  override used(): [number, Fact][] {
    return this.#records.used();
  }
  override get ranks(): readonly number[] {
    return this.#records.ranks;
  }
}
