/** Puts what happened to a record in order and gives every event its own moment. */
import type { Happened } from '#backend/files/read.ts';
import type { Line } from './old.ts';

/** Sorts them by time, and those of the same moment as they were added. */
export class Timeline<Event extends object> {
  readonly #rows: Happened<Event>[] = [];

  add(id: string, at: number, event: Event): void {
    this.#rows.push(Object.assign(event, { id, at: new Date(at) }));
  }

  /** Two of the same moment are a millisecond apart, so their files say which came first. */
  inOrder(): Happened<Event>[] {
    let last = 0;
    return this.#rows
      .toSorted((a, b) => a.at.getTime() - b.at.getTime())
      .map((event) => {
        last = Math.max(event.at.getTime(), last + 1);
        return Object.assign(event, { at: new Date(last) });
      });
  }
}

export interface Told {
  readonly at: number;
  readonly to: string | null;
  readonly who: Line['who'];
  /** Whether it was so before there was a log, which began with where everything stood. */
  readonly isOlder: boolean;
}

/** What a log says about one name in it, without what it says twice. */
export function toldOf(log: readonly Line[], name: string): Told[] {
  const all = log.flatMap(({ at, of, to, who }) => {
    const now = of === undefined && to !== null && typeof to === 'object' ? to[name] : of === name ? to : undefined;
    return typeof now === 'string' || now === null
      ? [{ at: Date.parse(at), to: now, who, isOlder: of === undefined }]
      : [];
  });
  return all.filter((one, n) => one.to !== (all[n - 1]?.to ?? null));
}
