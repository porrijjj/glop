/** Every file a record ever listed. What was made from one stays made from it, whatever became of that since. */
import { withoutLinks } from '#backend/rules/files.ts';
import { originsOf } from '#backend/rules/info.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import type { StagedEvent, TaskEvent } from './events.ts';
import { isFromOrigin } from './from-origin.ts';
import type { Placed, SavedStaged } from './read.ts';

type Origin = ReturnType<typeof originsOf>[number];
/** One that somebody looked at has its fingerprint. */
type Listed = ListedFile & { readonly sha256?: string };

/** The files that an event lists. */
export function filesIn(event: StagedEvent | TaskEvent): readonly Listed[] {
  if (event.what === 'commented') return event.files ?? [];
  if (event.what === 'attached') return [...(event.files ?? []), ...(event.supporting ?? [])];
  if (event.what === 'moved' && 'step' in event)
    return [...(event.files ?? []), ...(event.supporting ?? []), ...(event.evidence ?? [])];
  return event.what === 'validated' ? (event.evidence ?? []) : [];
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
  /** Whether it says all there is to say about these files, as whoever attached them or set them to In review did. */
  readonly isWhole: boolean;
}
const toldBy = (event: Placed<StagedEvent>): Told => ({
  at: event.at,
  event: event.id,
  files: filesIn(event),
  isWhole: event.what === 'attached' || event.what === 'moved',
});

/** What a fork has from its origin, in the order it was attached there, and the rest of what happened to it. */
function told(saved: Pick<SavedStaged, 'text' | 'events'>): Told[] {
  const {
    text: { fork },
    events,
  } = saved;
  // A comment gives a record with stages no files
  const all = events.filter((event) => event.what !== 'commented');
  if (!fork) return all.map(toldBy);
  const isThere = isFromOrigin(saved);
  const before = Array.from(
    Map.groupBy(fork.made_from ?? [], ({ at }) => at),
    ([at, files]) => ({ at: new Date(at), files, isWhole: true }),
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

  #add({ files, isWhole, ...from }: Told): void {
    for (const file of withoutLinks(files))
      if (isWhole || !this.#last.has(file.path)) this.#last.set(file.path, { ...from, file });
    for (const origin of files.flatMap(originsOf)) {
      const before = this.#last.get(origin.path ?? '');
      if (before) this.#named.set(origin, before);
    }
  }

  /** The one that was known then. One that somebody listed only later is better than none. */
  #before = (origin: Origin): Before | undefined => this.#named.get(origin) ?? this.#last.get(origin.path ?? '');

  /** The file that a source or a tool names, as it was when that was said. */
  named = (origin: Origin): Listed | undefined => this.#before(origin)?.file;

  /** What was said last about the file with this path, or else about one with the same content, so it follows a new name. */
  saidAbout(path: string, sha256: string): Omit<Before['file'], 'path' | 'sha256'> {
    const same = () => Array.from(this.#last.values()).findLast(({ file }) => file.sha256 === sha256);
    const { name, note, sources, tools, properties } = (this.#last.get(path) ?? same())?.file ?? {};
    const said = { name, note, sources, tools, properties };
    return Object.fromEntries(Object.entries(said).filter(([, one]) => one !== undefined));
  }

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
