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

/** The same loop as seen from each name in it. */
export const turns = <T>(loop: readonly T[]): T[][] =>
  loop.map((_, index) => [...loop.slice(index), ...loop.slice(0, index)]);

/** What to say about the first name of a loop. */
export const leadsBack = ([first = '', ...rest]: readonly string[]): string =>
  `${first} leads back to itself through ${rest.join(', ') || 'itself'}, so remove the loop.`;
