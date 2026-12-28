/** Every file a record ever listed. What was made from one stays made from it, whatever became of that since. */
import { withoutLinks } from '#backend/rules/files.ts';
import { originsOf } from '#backend/rules/info.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import type { StagedEvent, TaskEvent } from './events.ts';
import type { Placed, SavedStaged } from './read.ts';

type Origin = ReturnType<typeof originsOf>[number];
/** One that somebody handed in has its fingerprint. */
type Listed = ListedFile & { readonly sha256?: string };

/** The files that an event lists. */
export function filesIn(event: StagedEvent | TaskEvent): readonly Listed[] {
  if (event.what === 'commented' || event.what === 'live') return event.files ?? [];
  if (event.what === 'handed in') return [...event.files, ...(event.attachments ?? [])];
  if (event.what === 'validated' || event.what === 'reviewed') return event.evidence ?? [];
  return [];
}

/** A file as somebody listed it, and when. */
interface Before {
  readonly at: Date;
  /** The ID of the event. None for one that a fork only knows from its origin. */
  readonly event?: string;
  readonly file: Exclude<Listed, { link: string }>;
}

interface Told {
  readonly at: Date;
  readonly event?: string;
  readonly files: readonly Listed[];
  /** Only a hand-in says all there is to say about a file. */
  readonly isHandIn: boolean;
}
const toldBy = (event: Placed<StagedEvent>): Told => ({
  at: event.at,
  event: event.id,
  files: filesIn(event),
  isHandIn: event.what === 'handed in',
});

/** What a fork has from its origin, in the order it was handed in there, and the rest of what happened to it. */
function told({ text: { fork }, events }: Pick<SavedStaged, 'text' | 'events'>): Told[] {
  // A comment gives a record with stages no files
  const all = events.filter((event) => event.what !== 'commented');
  if (!fork) return all.map(toldBy);
  const inherited = new Set(Object.values(fork.inherited));
  const isThere = (event: Placed<StagedEvent>) => inherited.has('hand_in' in event ? event.hand_in : event.id);
  const before = Array.from(
    Map.groupBy(fork.made_from ?? [], ({ at }) => at),
    ([at, files]) => ({ at: new Date(at), files, isHandIn: true }),
  );
  const there = [...before, ...all.filter(isThere).map(toldBy)];
  return [
    ...there.toSorted((a, b) => a.at.getTime() - b.at.getTime()),
    ...all.filter((event) => !isThere(event)).map(toldBy),
  ];
}

export class Ever {
  /** Each file by its path, as it was last. */
  readonly #last = new Map<string, Before>();
  readonly #named = new WeakMap<Origin, Before>();

  constructor(saved: Pick<SavedStaged, 'text' | 'events'>) {
    for (const one of told(saved)) this.#add(one);
  }

  /** The path of every file that something here can be made from. */
  get paths(): ReadonlySet<string> {
    return new Set(this.#last.keys());
  }

  #add({ files, isHandIn, ...from }: Told): void {
    for (const file of withoutLinks(files))
      if (isHandIn || !this.#last.has(file.path)) this.#last.set(file.path, { ...from, file });
    for (const origin of files.flatMap(originsOf)) {
      const before = this.#last.get(origin.path ?? '');
      if (before) this.#named.set(origin, before);
    }
  }

  /** The one that was known then. One that somebody listed only later is better than none. */
  #before = (origin: Origin): Before | undefined => this.#named.get(origin) ?? this.#last.get(origin.path ?? '');

  /** The file that a source or a tool names, as it was when that was said. */
  named = (origin: Origin): Listed | undefined => this.#before(origin)?.file;

  /** Every file that these were made from or with, also through others. */
  behind(files: readonly Listed[]): Before[] {
    const found = new Set<Before>();
    const add = (file: Listed) => {
      for (const before of originsOf(file).map(this.#before)) if (before) found.add(before);
    };
    files.forEach(add);
    // Goes on with those that it adds
    for (const { file } of found) add(file);
    return [...found];
  }
}
