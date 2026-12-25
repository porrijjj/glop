/** What stands after branches were put together that didn't know of each other. */
import { isDeepStrictEqual } from 'node:util';
import { addressOf } from '#backend/rules/files.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';

interface Following {
  readonly id: string;
  readonly follows?: readonly string[];
  readonly files: readonly ListedFile[];
  readonly attachments?: readonly ListedFile[];
  readonly note?: string;
}

/** Whether two list exactly the same files, with the same said about them. */
export const isAlike = (one: Following, other: Following): boolean =>
  isDeepStrictEqual([one.files, one.attachments, one.note], [other.files, other.attachments, other.note]);

const NAMED = 3;

/** The files that only some of these have, or all when they have the same names. */
function apart(rows: readonly Following[]): string {
  const all = rows.map(({ files }) => files.map(addressOf));
  const own = all.map((names) => names.filter((name) => !all.every((others) => others.includes(name))));
  return (own.every((names) => names.length === 0) ? all : own)
    .map((names) => {
      const rest = names.length > NAMED ? [`${names.length - NAMED} more`] : [];
      return `once with ${[...names.slice(0, NAMED), ...rest].join(', ') || 'none of these'}`;
    })
    .join(' and ');
}

/** Events of one kind that no other follows yet. More than one means that somebody has to say what counts. */
export class Last<Of extends Following> {
  #all: readonly Of[] = [];

  add(event: Of): void {
    this.#all = [...this.#all.filter(({ id }) => !(event.follows ?? []).includes(id)), event];
  }

  change(work: (one: Of) => Of): void {
    this.#all = this.#all.map(work);
  }

  /** Those that still name a file, oldest first. */
  get withFiles(): readonly Of[] {
    return this.#all.filter((one) => one.files.length > 0);
  }

  get all(): readonly Of[] {
    return this.#all;
  }

  /** What two branches did, or nothing. Two that did exactly the same leave nothing to say. */
  get apart(): string | undefined {
    const all = this.withFiles.filter((one, n, rows) => rows.findIndex((other) => isAlike(one, other)) === n);
    return all.length > 1 ? `on two branches, ${apart(all)}` : undefined;
  }
}
