/** Which names each name leads to, such as the steps a step waits for. */
export type Graph = ReadonlyMap<string, readonly string[]>;

/**
 * `order` has every name after all that it leads to. `loops` has every way that leads from a name back to itself: each
 * name in it leads to the next one, and the last one to the first.
 */
export function walk(graph: Graph): { order: readonly string[]; loops: readonly (readonly string[])[] } {
  const done = new Set<string>();
  const path: string[] = [];
  const loops: string[][] = [];
  const visit = (name: string) => {
    if (done.has(name)) return;
    if (path.includes(name)) {
      loops.push(path.slice(path.indexOf(name)));
      return;
    }
    path.push(name);
    for (const next of graph.get(name) ?? []) visit(next);
    path.pop();
    done.add(name);
  };
  for (const name of graph.keys()) visit(name);
  return { order: [...done], loops };
}

/**
 * All names, where those that lead to each other stand together, and every such group behind all that it leads to. It calls
 * nothing again for the next name, so a way can be as long as it likes.
 */
export function together<T extends string | number>(graph: ReadonlyMap<T, readonly T[]>): T[][] {
  const groups: T[][] = [];
  const open: T[] = [];
  /** The first name that each leads back to, by its place, or none once it is in a group. */
  const back = new Map<T, number>();
  const way: { readonly name: T; readonly place: number; readonly at: number; readonly left: T[] }[] = [];
  const enter = (name: T) => {
    way.push({ name, place: back.size, at: open.length, left: [...(graph.get(name) ?? [])] });
    back.set(name, back.size);
    open.push(name);
  };
  const leadsTo = (name: T, next: T) =>
    back.set(name, Math.min(back.get(name) ?? Infinity, back.get(next) ?? Infinity));
  for (const start of graph.keys()) {
    if (!back.has(start)) enter(start);
    for (let now = way.at(-1); now; now = way.at(-1)) {
      const next = now.left.pop();
      if (next !== undefined) {
        if (back.has(next)) leadsTo(now.name, next);
        else enter(next);
        continue;
      }
      way.pop();
      if (back.get(now.name) === now.place) {
        const group = open.splice(now.at);
        for (const one of group) back.set(one, Infinity);
        groups.push(group);
      }
      const before = way.at(-1);
      if (before) leadsTo(before.name, now.name);
    }
  }
  return groups;
}

/** The same loop as seen from each name in it. */
export const turns = <T>(loop: readonly T[]): T[][] =>
  loop.map((_, index) => [...loop.slice(index), ...loop.slice(0, index)]);

/** What to say about the first name of a loop. */
export const leadsBack = ([first = '', ...rest]: readonly string[]): string =>
  `${first} leads back to itself through ${rest.join(', ') || 'itself'}, so remove the loop.`;
