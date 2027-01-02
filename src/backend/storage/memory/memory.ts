/**
 * What a project in memory answers, only for tests. With it they show that nothing of Glopper counts on a disk. It does what
 * `storage.ts` says and no more: it knows no links, no other program and no system with rules of its own. It answers at once,
 * and `late.ts` makes a storage of that.
 */
import type { Spot } from '#backend/files/asked-for.ts';
import { isListable } from '#backend/files/inside.ts';
import { Gathering, isOurs, type Mark, type Portion } from '#backend/files/look.ts';
import type { Names } from '#backend/files/names.ts';
import { HOME, isIn, settingAt } from '#backend/files/places.ts';
import type { NotRead } from '#backend/files/shut.ts';
import { foldersTo, isOthers, isSkipped, Walk } from '#backend/storage/disk/walk.ts';
import type { Listener, Now } from '#backend/storage/storage.ts';
import { isElsewhere, type Kept, opened } from './kept.ts';
import { realOf } from './real.ts';

/** As much of a large file as comes at once. */
const PIECE = 1 << 20;

/** What there is to say of some places. Whatever has nothing is left out. */
const each = <Of>(places: readonly string[], ask: (place: string) => Of | undefined): ReadonlyMap<string, Of> =>
  new Map(
    places.flatMap((place) => {
      const answer = ask(place);
      return answer === undefined ? [] : [[place, answer] as const];
    }),
  );

export class Memory {
  readonly #kept: Kept;

  constructor(kept: Kept) {
    this.#kept = kept;
  }

  #mark = (place: string): Mark | undefined => this.#kept.files.get(place)?.mark;

  list = (from: readonly string[] = ['']): Portion => {
    const walk = new Walk(this.#kept.folder);
    for (let folders = [...from]; folders.length > 0;)
      folders = folders.flatMap((folder) => walk.take(folder, this.#kept.rows(folder)));
    for (const place of walk.others()) walk.mark(place, this.#mark(place));
    return walk.found();
  };

  marks = (places: readonly string[]) => each(places, this.#mark);
  listed = (places: readonly string[]) => each<Mark | NotRead>(places, this.#mark);
  contents = (places: readonly string[]) => each(places, (place) => this.#kept.read(place));
  texts = (places: readonly string[]) =>
    each(places, (place) => {
      const content = this.#kept.read(place);
      return 'code' in content ? content : content.toString();
    });
  inside = (folders: readonly string[]) =>
    each<readonly string[] | NotRead>(folders, (folder) => {
      const rows = this.#kept.rows(folder);
      return typeof rows === 'string' ? { code: rows } : rows?.map(({ name }) => name);
    });
  below = (folders: readonly string[]) =>
    each<readonly string[] | NotRead>(folders, (folder) => {
      const start = folder === '' ? 0 : folder.length + 1;
      return this.#kept.isFolder(folder) ? this.#kept.in(folder).map((place) => place.slice(start)) : undefined;
    });
  places = (places: readonly string[]) =>
    each(places, (place) => (this.#kept.files.has(place) && isListable(place) ? place : undefined));
  real = (places: readonly string[]) =>
    each<string | NotRead>(
      places.filter((place) => this.#kept.files.has(place)),
      (place) => {
        const content = this.#kept.read(place);
        return 'code' in content ? content : realOf(this.#kept, place, content);
      },
    );
  within = (folders: readonly string[]) =>
    each(
      folders.flatMap((folder) => this.#kept.in(folder)).filter((place) => !isOurs(place)),
      this.#mark,
    );

  #isOfOthers = (folder: string): boolean => {
    const rows = this.#kept.rows(folder);
    return typeof rows === 'object' && isOthers(this.#kept.folder, folder, rows);
  };
  spots = (folders: readonly string[]) =>
    each(folders, (folder): Spot => {
      const all = foldersTo(folder);
      const other = all.find((one) => this.#kept.files.has(one));
      const isLeft = isIn(folder.toLowerCase(), HOME) || isSkipped(folder) || all.some(this.#isOfOthers);
      return {
        isThere: other === folder || this.#kept.isFolder(folder),
        other,
        isLink: false,
        isListed: other === undefined && !isLeft,
      };
    });

  read = (place: string, onPiece: (piece: Buffer) => void): NotRead | undefined => {
    const content = this.#kept.read(place);
    if ('code' in content) return content;
    for (let at = 0; at < content.length; at += PIECE) onPiece(content.subarray(at, at + PIECE));
    return undefined;
  };
  open = (place: string) => {
    const content = this.#kept.read(place);
    return 'code' in content ? content : opened(content, this.#mark(place));
  };

  /** It looks at everything. Only after something of another project came or went that isn't enough, since all around it can be ours or not. */
  now = (names: Names): Now | undefined => {
    const all = new Gathering();
    all.add(this.list());
    const { files, shut } = all.whole;
    const named = [...names];
    const isOfOther = named.some(([place]) => !isIn(place, HOME) && `/${place}/`.includes(`/${HOME}/`));
    if (isOfOther || [...shut.keys()].some((place) => settingAt(place) !== place)) return undefined;
    const isNamed = ([place]: readonly [string, unknown]) =>
      named.some(([one, isMoved]) => place === one || (isMoved && isIn(place, one)));
    const gone = named.filter(([place, isMoved]) => isMoved || this.#kept.in(place).length === 0);
    return {
      files: new Map([...files].filter(isNamed)),
      gone: new Set(gone.map(([place]) => place)),
      shut: new Map([...shut].filter(isNamed)),
    };
  };
  left = (names: Names): readonly string[] => {
    const moved = [...names].flatMap(([place, isMoved]) => (isMoved && !isIn(place, HOME) ? [place] : []));
    return this.list().left.filter((folder) => moved.some((place) => isIn(folder, place)));
  };

  settle = (): void => {}; // nothing is ever left halfway
  changes = (): number => this.#kept.changes;
  isChanging = (): boolean => false;

  listen = (listener: Listener) => {
    const { listeners } = this.#kept;
    listeners.add(listener);
    return {
      isUpToDate: () => listeners.has(listener),
      isElsewhere: () => isElsewhere(this.#kept),
      close: () => {
        listeners.delete(listener);
      },
    };
  };
}
