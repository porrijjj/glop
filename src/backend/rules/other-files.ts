/** Which files make a step another one than it was. */
import { type FilesOfStep, linesOf } from './fingerprint.ts';

/** One that is gone keeps what was in it, and is a problem of its own. So it is never among these. */
type Became = 'changed' | 'attached' | 'detached';
export interface OtherFile {
  readonly path: string;
  readonly became: Became;
}

type Named = ReturnType<typeof linesOf>[number];

/** Those that these have and the others don't. A file that is called something else there is the same, but two of these that are the same are still two. */
function without(all: readonly Named[], others: readonly Named[]): Named[] {
  const only = (some: readonly Named[], rest: readonly Named[]) =>
    some.filter(({ path, line }) => !rest.some((one) => one.path === path && one.line === line));
  const renamed = Map.groupBy(only(others, all), ({ line }) => line);
  return only(all, others).filter(({ line }) => renamed.get(line)?.pop() === undefined);
}

/** What is called something else now is still the same, as it is for the fingerprint. */
export function otherFiles(then: FilesOfStep, now: FilesOfStep): OtherFile[] {
  const [before, today] = [linesOf(then), linesOf(now)];
  const [gone, fresh] = [without(before, today), without(today, before)];
  const had = new Set(gone.map(({ path }) => path));
  const has = new Set(fresh.map(({ path }) => path));
  return [
    ...fresh.map(({ path }): OtherFile => ({ path, became: had.has(path) ? 'changed' : 'attached' })),
    ...gone.filter(({ path }) => !has.has(path)).map(({ path }): OtherFile => ({ path, became: 'detached' })),
  ];
}
