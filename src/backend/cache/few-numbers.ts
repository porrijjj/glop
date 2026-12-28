import { NOTHING, Numbers } from './numbers.ts';

/** A number for each of a few items, which would leave nearly all of the memory for `Numbers` empty. */
export class FewNumbers extends Numbers {
  readonly #own = new Map<number, number>();

  override get(item: number): number {
    return this.#own.get(item) ?? NOTHING;
  }
  override set(item: number, value: number): void {
    this.#own.set(item, value);
  }
}
