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
  /** What it says since then, such as without the files that were handed in. */
  now: Of;
  /** Whether everything it goes back to is there. */
  readonly isWhole: boolean;
  /** How many came before it. */
  readonly place: number;
  /** Those among them that whoever wrote it didn't know of. */
  readonly unknown: ReadonlySet<Known<Of>>;
  /** Those that say the same and didn't know of it, nor it of them. */
  readonly twins: Set<Known<Of>>;
  /** Those that name it under `follows`. */
  readonly next: Known<Of>[];
}

/** Events of one kind that no other follows yet. More than one means that somebody has to say what counts. */
export class Last<Of extends Following> {
  readonly #known = new Map<string, Known<Of>>();
  readonly #all: Known<Of>[] = [];
  /** Those that no other names under `follows`. */
  readonly #ends = new Set<Known<Of>>();
  #standing: readonly Known<Of>[] = [];

  /** Gives one that says the same without knowing of this one, if there is any. */
  add(event: Of): Of | undefined {
    const follows = event.follows ?? [];
    const named = follows.flatMap((id) => this.#known.get(id) ?? []);
    const unknown = this.#unknownTo(named);
    // After something that is missing, nobody can say whether it knew of another
    const isWhole = named.length === follows.length && named.every((one) => one.isWhole);
    const others = unknown.filter((one) => isWhole && one.isWhole);
    const twins = new Set(others.filter((one) => isAlike(one.event, event)));
    const place = this.#all.length;
    const own: Known<Of> = { event, now: event, isWhole, place, unknown: new Set(unknown), twins, next: [] };
    for (const one of twins) one.twins.add(own);
    for (const one of named) {
      one.next.push(own);
      this.#ends.delete(one);
    }
    this.#known.set(event.id, own);
    this.#all.push(own);
    this.#ends.add(own);
    this.#standing = [...this.#ends].filter(stands);
    return [...twins].at(-1)?.event;
  }

  /** Those that nobody knew of who only knew these, oldest first. */
  #unknownTo(named: readonly Known<Of>[]): Known<Of>[] {
    const [first, ...rest] = named.map((one) => new Set([...one.unknown, ...this.#all.slice(one.place + 1)]));
    const missed = first ? [...first].filter((one) => rest.every((others) => others.has(one))) : this.#all;
    return missed.filter((one) => !named.includes(one));
  }

  /** Changes what those that stand say. */
  change(work: (one: Of) => Of): void {
    for (const one of this.#standing) one.now = work(one.now);
  }

  /** Those that still name a file, oldest first. */
  get withFiles(): readonly Of[] {
    return this.all.filter((one) => one.files.length > 0);
  }

  get all(): readonly Of[] {
    return this.#standing.map(({ now }) => now);
  }

  /** What two branches did, or nothing. Two that did exactly the same leave nothing to say. */
  get apart(): string | undefined {
    const all = this.withFiles.filter((one, n, rows) => rows.findIndex((other) => isAlike(one, other)) === n);
    return all.length > 1 ? `on two branches, ${apart(all)}` : undefined;
  }
}

/** All that came after one of them. What follows an event also follows its twins. */
function after<Of>(one: Known<Of>): ReadonlySet<Known<Of>> {
  const found = new Set<Known<Of>>();
  const open = new Set([one]);
  // A set also goes through what is added on the way
  for (const { next, twins } of open)
    for (const other of [next, ...Array.from(twins, (twin) => twin.next)].flat()) {
      found.add(other);
      open.add(other);
    }
  return found;
}

/**
 * Whether nothing took its place. When one branch goes from A to B and another from B to A, each takes the place of the other,
 * so both stand.
 */
const stands = <Of>(one: Known<Of>): boolean =>
  one.next.length === 0 && [...after(one)].every((other) => after(other).has(one));
