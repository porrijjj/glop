/**
 * A whole number for each item, all in one piece of memory. The items of one kind mostly have a gap before them, where those
 * of other kinds are, and an ordinary list with a gap in it is slow.
 */
export const NOTHING = -1;

/** Items from the lowest up. Going through memory from start to end is much faster than jumping around in it. */
export function upwards(items: readonly number[]): Int32Array {
  const isHere = new Uint8Array(items.reduce((most, item) => Math.max(most, item), 0) + 1);
  for (const item of items) isHere[item] = 1;
  const all = new Int32Array(items.length);
  let found = 0;
  for (let item = 0; item < isHere.length; item += 1) {
    if (isHere[item] !== 1) continue;
    all[found] = item;
    found += 1;
  }
  return all;
}

export class Numbers {
  #all = new Int32Array(1024).fill(NOTHING);

  get = (item: number): number => this.#all[item] ?? NOTHING;

  set(item: number, value: number): void {
    if (item >= this.#all.length) {
      const more = new Int32Array(2 * item).fill(NOTHING);
      more.set(this.#all);
      this.#all = more;
    }
    this.#all[item] = value;
  }

  /**
   * Which of some items has the most, by what `room` makes of its number. None while all have nothing. Counting up here is
   * several times as fast as `for of`, which counts with 100,000 records in every column.
   */
  widest(items: Int32Array, room: (value: number, item: number) => number): number | undefined {
    const all = this.#all;
    let [widest, most] = [NOTHING, -Infinity];
    for (let at = 0; at < items.length; at += 1) {
      const item = items[at] ?? 0;
      const value = all[item] ?? NOTHING;
      if (value === NOTHING) continue;
      const own = room(value, item);
      if (own <= most) continue;
      widest = item;
      most = own;
    }
    return widest === NOTHING ? undefined : widest;
  }
}
