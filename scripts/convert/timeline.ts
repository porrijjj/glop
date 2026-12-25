/** Puts what happened to a record in order and gives every event its own moment. */
import type { Happened } from '#backend/files/read.ts';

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
