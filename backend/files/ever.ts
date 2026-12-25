/** Every file an asset ever listed. What was made from one stays made from it, whatever became of that since. */
import { withoutLinks } from '#backend/rules/files.ts';
import { originsOf, pathsIn } from '#backend/rules/info.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import type { AssetEvent, TaskEvent } from './events.ts';
import type { SavedAsset } from './read.ts';

type Origin = ReturnType<typeof originsOf>[number];
/** One that somebody handed in has its fingerprint. */
type Listed = ListedFile & { readonly sha256?: string };

/** The files that an event lists. */
export function filesIn(event: AssetEvent | TaskEvent): readonly Listed[] {
  if (event.what === 'commented' || event.what === 'live') return event.files ?? [];
  if (event.what === 'handed in') return [...event.files, ...(event.attachments ?? [])];
  if (event.what === 'validated' || event.what === 'reviewed') return event.evidence ?? [];
  return [];
}

export class Ever {
  /** The path of every file that something here can be made from. */
  readonly paths: ReadonlySet<string>;
  readonly #named = new WeakMap<Origin, Listed>();

  constructor({ text: { fork }, events }: Pick<SavedAsset, 'text' | 'events'>) {
    const last = new Map<string, Listed>();
    // A comment gives an asset no files
    for (const event of events) if (event.what !== 'commented') this.#add(event, last);
    // What a fork has from its origin was made from files of that, which didn't all come along
    const inherited = new Set(Object.values(fork?.inherited ?? {}));
    const there = events.filter((event) => inherited.has('hand_in' in event ? event.hand_in : event.id));
    this.paths = new Set([...last.keys(), ...there.flatMap(filesIn).flatMap(pathsIn)]);
  }

  /** `last` has each file by its path, as it was before. */
  #add(event: AssetEvent, last: Map<string, Listed>): void {
    const files = filesIn(event);
    // Only a hand-in says all there is to say about a file
    for (const file of withoutLinks(files))
      if (event.what === 'handed in' || !last.has(file.path)) last.set(file.path, file);
    for (const origin of files.flatMap(originsOf)) {
      const file = last.get(origin.path ?? '');
      if (file) this.#named.set(origin, file);
    }
  }

  /** The file that a source or a tool names, as it was when that was said. */
  named = (origin: Origin): Listed | undefined => this.#named.get(origin);
}
