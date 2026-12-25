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
const isAlike = (one: Following, other: Following): boolean =>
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

interface Known<Of> {
  readonly event: Of;
  /** With all that say the same and didn't know of each other, so that what follows one of them follows all. */
  group: ReadonlySet<Known<Of>>;
  isOver: boolean;
}

/** Events of one kind that no other follows yet. More than one means that somebody has to say what counts. */
export class Last<Of extends Following> {
  #all: readonly Of[] = [];
  readonly #known = new Map<string, Known<Of>>();

  /** Gives one that says the same without knowing of this one, if there is any. */
  add(event: Of): Of | undefined {
    const before = this.#before(event);
    const twins = [...this.#known.values()].filter((one) => !before.has(one) && isAlike(one.event, event));
    const own: Known<Of> = { event, group: new Set(), isOver: twins.some((one) => one.isOver) };
    const group = new Set([...twins.flatMap((one) => [...one.group]), own]);
    for (const one of group) one.group = group;
    this.#known.set(event.id, own);
    for (const id of event.follows ?? []) for (const one of this.#known.get(id)?.group ?? []) one.isOver = true;
    this.#all = [...this.#all, event].filter(({ id }) => this.#known.get(id)?.isOver === false);
    return twins.at(-1)?.event;
  }

  /** Everything that somebody knew of who wrote this. */
  #before({ follows = [] }: Of): ReadonlySet<Known<Of>> {
    const found = new Set<Known<Of>>();
    const next = [...follows];
    for (let id = next.pop(); id !== undefined; id = next.pop())
      for (const one of this.#known.get(id)?.group ?? []) {
        if (found.has(one)) continue;
        found.add(one);
        next.push(...(one.event.follows ?? []));
      }
    return found;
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

  /** Every one there ever was, oldest first. */
  get ever(): readonly Of[] {
    return Array.from(this.#known.values(), ({ event }) => event);
  }

  /** What two branches did, or nothing. Two that did exactly the same leave nothing to say. */
  get apart(): string | undefined {
    const all = this.withFiles.filter((one, n, rows) => rows.findIndex((other) => isAlike(one, other)) === n);
    return all.length > 1 ? `on two branches, ${apart(all)}` : undefined;
  }
}
