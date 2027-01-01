/**
 * Puts the records of a list under headings and under each other. It only knows them by their numbers, so it is the same
 * for every property and every type of record.
 */

/** One property that splits a list. */
export interface Split {
  readonly property: string;
  /** Its choices, in order. `item` is the record a choice stands for, such as the one that its tab groups by. */
  readonly choices: readonly { readonly id: string; readonly item?: number }[];
  /** Those to show even with nothing in them. */
  readonly always: ReadonlySet<string>;
  /** Which of the choices an item has, by their places in that list. */
  readonly of: (item: number) => readonly number[];
}

/** What to fold or open. A later one wins over an earlier one. */
export interface Fold {
  readonly key: string;
  readonly open: boolean;
  /** With everything under it. */
  readonly all?: boolean | undefined;
}

interface Line {
  readonly item: number;
  /** The one it stands under, if it is another record and no heading. */
  readonly up: Line | undefined;
  readonly depth: number;
  readonly children: number;
  readonly open: boolean;
}

export interface Heading {
  readonly key: string;
  readonly value?: { readonly property: string; readonly choice: string };
  readonly item?: number;
  readonly depth: number;
  readonly count: number;
  readonly open: boolean;
  /** Those right under it, in order, without what is folded away. */
  readonly lines: readonly Line[];
}

export interface Wanted {
  /** In the order they shall stand in. */
  readonly items: readonly number[];
  readonly splits: readonly Split[];
  /** What a record sits under. Without it none stands under another. */
  readonly parentsOf?: ((item: number) => readonly number[]) | undefined;
  readonly folds: readonly Fold[];
  /** What a record is called in a key. */
  readonly idOf: (item: number) => string;
}

export const within = (key: string, next: string): string => (key === '' ? next : `${key}/${next}`);
const headingKey = (above: string, property: string, choice: string) =>
  within(above, `${property}:${encodeURIComponent(choice)}`);

/** Whether something is open. Everything is, unless it was folded. */
function openIn(folds: readonly Fold[]): (key: string) => boolean {
  const numbered = folds.map((fold, place) => ({ ...fold, place }));
  const own = new Map(numbered.map((fold) => [fold.key, fold]));
  const all = new Map(numbered.filter((fold) => fold.all === true).map((fold) => [fold.key, fold]));
  return (key) => {
    let last = own.get(key);
    const ask = (above: string) => {
      const fold = all.get(above);
      if (fold && fold.place > (last?.place ?? -1)) last = fold;
    };
    if (all.size > 0) for (let end = key.length; end > 0; end = key.lastIndexOf('/', end - 1)) ask(key.slice(0, end));
    ask('');
    return last?.open ?? true;
  };
}

/** Everything a record sits under, however far up. */
function allAbove(item: number, parentsOf: (item: number) => readonly number[]): Set<number> {
  const found = new Set<number>();
  const next = [...parentsOf(item)];
  for (let up = next.pop(); up !== undefined; up = next.pop()) {
    if (found.has(up)) continue;
    found.add(up);
    next.push(...parentsOf(up));
  }
  return found;
}

/**
 * The nearest that are here of all a record sits under. With several at the same distance it is each of them, but none that
 * is above another of them.
 */
function nearest(
  item: number,
  here: ReadonlySet<number>,
  parentsOf: (item: number) => readonly number[],
): readonly number[] {
  let above = parentsOf(item);
  if (above.length === 0) return above;
  const seen = new Set([item]);
  while (above.length > 0) {
    const found = above.filter((one) => here.has(one));
    if (found.length > 1) return found.filter((one) => !found.some((other) => allAbove(other, parentsOf).has(one)));
    if (found.length > 0) return found;
    for (const one of above) seen.add(one);
    above = [...new Set(above.flatMap(parentsOf))].filter((one) => !seen.has(one));
  }
  return [];
}

/** Which of some records stand at the top, and which under each other. */
function nested(items: readonly number[], parentsOf: Wanted['parentsOf']) {
  const under = new Map<number, number[]>();
  if (!parentsOf) return { tops: items, under };
  const here = new Set(items);
  const tops: number[] = [];
  for (const item of items) {
    const parents = nearest(item, here, parentsOf);
    if (parents.length === 0) tops.push(item);
    for (const parent of parents) {
      const others = under.get(parent);
      if (others) others.push(item);
      else under.set(parent, [item]);
    }
  }
  return { tops, under };
}

/** Which records each choice has. A record that a choice stands for is its heading, and never one of those under it. */
function split(items: readonly number[], { choices, of }: Split) {
  const own = choices.map((): number[] => []);
  const led = new Set<number>();
  const none: number[] = [];
  for (const item of items) {
    const mine = of(item);
    for (const place of mine) {
      if (choices[place]?.item === item) led.add(place);
      else own[place]?.push(item);
    }
    if (mine.length === 0) none.push(item);
  }
  return { own, led, none };
}

/** Every heading in order, each with its lines. With nothing to split by there is one for all of them. */
export function arrange({ items, splits, parentsOf, folds, idOf }: Wanted): Heading[] {
  const isOpen = openIn(folds);
  const headings: Heading[] = [];

  function linesOf(some: readonly number[], heading: string): Line[] {
    const { tops, under } = nested(some, parentsOf);
    const lines: Line[] = [];
    const putLine = (item: number, up: Line | undefined, above: string) => {
      const children = under.get(item) ?? [];
      const key = folds.length > 0 ? within(above, idOf(item)) : '';
      const line = { item, up, depth: up ? up.depth + 1 : 0, children: children.length, open: isOpen(key) };
      lines.push(line);
      if (line.open) for (const child of children) putLine(child, line, key);
    };
    for (const item of tops) putLine(item, undefined, heading);
    return lines;
  }

  function put(some: readonly number[], [first, ...rest]: readonly Split[], above: string, depth: number): void {
    if (!first) return;
    const { own, led, none } = split(some, first);
    const add = (choice: string, held: readonly number[], item?: number) => {
      const key = headingKey(above, first.property, choice);
      const open = isOpen(key);
      headings.push({
        key,
        value: { property: first.property, choice },
        ...(item !== undefined && { item }),
        depth,
        count: held.length,
        open,
        lines: rest.length === 0 && open ? linesOf(held, key) : [],
      });
      if (open && held.length > 0) put(held, rest, key, depth + 1);
    };
    for (const [place, { id, item }] of first.choices.entries()) {
      const held = own[place] ?? [];
      if (held.length > 0 || led.has(place) || first.always.has(id)) add(id, held, item);
    }
    if (none.length > 0) add('', none);
  }

  if (splits.length === 0) return [{ key: '', depth: 0, count: items.length, open: true, lines: linesOf(items, '') }];
  put(items, splits, '', 0);
  return headings;
}
