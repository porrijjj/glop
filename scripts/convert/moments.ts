/** When something happened that no log says. The date of a file isn't asked, since Git gives every file a new one in a new clone. */
import type { Line } from './old.ts';

export interface Moments {
  /** The first and the last moment at which something is known about a record. */
  readonly first: Date;
  readonly last: Date;
}

/** What is said at some time, which can also say none. */
export const timesOf = (rows: readonly { readonly at?: string }[]): string[] => rows.flatMap(({ at }) => at ?? []);

export function momentsOf(times: readonly string[]): Moments | undefined {
  const all = times.map((one) => Date.parse(one));
  return all.length === 0 ? undefined : { first: new Date(Math.min(...all)), last: new Date(Math.max(...all)) };
}

/** The lines of a log that are about one task. The first line of a log can be about all of them. */
export const about = (log: readonly Line[], id: string): Line[] =>
  log.filter(({ of, to }) =>
    of === undefined ? typeof to === 'object' && to !== null && id in to : [id, `${id}/assignee`].includes(of),
  );
