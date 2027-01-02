/** Finds out what a project calls a file that lies outside of it. */
import { existsSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, parse, relative, resolve } from 'node:path';
import { canBeOutside, nameOutside, outsideFile } from '#backend/rules/files.ts';
import { isHidden } from './below.ts';
import { refuseMissing } from './on-computer.ts';
import { rememberOutside } from './outside-folders.ts';
import { type OutsideFolder, reallyAt } from './outside-known.ts';
import { whyUnlisted } from './pieces.ts';
import { realPath } from './real-path.ts';
import { NotSaved } from './write.ts';

/** Where systems keep what programs save for somebody, such as passwords, in their own folder. They only hide it on the screen. */
const HIDDEN = new Set(['appdata', 'library']);

/** The path from a folder to what is in it, or nothing for the folder itself. None for what lies elsewhere. */
function pathFrom(folder: string, file: string): string | undefined {
  const path = relative(folder, file).replaceAll('\\', '/');
  return isAbsolute(path) || /^\.\.(?:\/|$)/u.test(path) ? undefined : path;
}

const isAround = (folder: string, other: string) => pathFrom(folder, other) !== undefined;

interface Around {
  /** The folder of the project. */
  readonly root: string;
  /** That of whoever uses this computer. */
  readonly home: string;
}

/**
 * The folder that a project has for such a file: the first one on the way there that isn't also on the way to the project.
 * Nobody's own folder is one, nor what that is in, since everything they have would be in there.
 */
export function folderFor(file: string, { root, home }: Around): string {
  let folder = parse(file).root;
  for (const name of (pathFrom(folder, file) ?? '').split('/').slice(0, -1)) {
    folder = join(folder, name);
    if (!isAround(folder, root) && !isAround(folder, home)) return folder;
  }
  const own = dirname(file).replaceAll('\\', '/');
  throw new NotSaved(`${file} is directly in ${own}, which cannot be an outside folder. Put it in a subfolder first`);
}

/** Refuses what is hidden, from the folder that a project would have for it. */
function refuseHidden(file: string, folder: string, { home }: Around): void {
  const inside = `${basename(folder)}/${pathFrom(folder, file) ?? ''}`;
  const [own = ''] = (pathFrom(home, folder) ?? '').toLowerCase().split('/');
  if (isHidden(inside) || HIDDEN.has(own))
    throw new NotSaved(`${file} is in a hidden folder. Move it into another folder first`);
}

interface Options extends Around {
  /** Those that this computer has for the project. */
  readonly known: readonly OutsideFolder[];
  /** Every file outside that the project names. */
  readonly named: () => readonly string[];
}

/** So many files of a folder are looked for in another one before it counts as another one. */
const MANY = 200;

export class Outside {
  readonly #options: Options;
  readonly #added = new Map<string, OutsideFolder>();
  /** Each by the file that somebody named, so that it stays the same while a change is worked out again. */
  readonly #named = new Map<string, string>();

  constructor(options: Options) {
    this.#options = options;
  }

  /** Those that this computer hears of for the first time. */
  get added(): readonly OutsideFolder[] {
    return [...this.#added.values()];
  }

  /** Every one that this computer has, by what the project calls it. */
  get all(): readonly OutsideFolder[] {
    return [...this.#options.known.filter(({ name }) => !this.#added.has(name)), ...this.#added.values()];
  }

  /** From now on, this computer finds what was named. */
  async keep(): Promise<void> {
    const { home, root } = this.#options;
    if (this.#added.size > 0) await rememberOutside(home, root, [...this.#added.values()]);
  }

  /** The full path of a file or a folder by what the project calls it. None for one in the project, and while it isn't here. */
  full(place: string): string | undefined {
    const { folder, path = '' } = outsideFile(place) ?? {};
    const own = this.all.find(({ name }) => name === folder);
    return own && join(own.folder, path).replaceAll('\\', '/');
  }

  /** What the project calls a file, given its full path. */
  nameOf(file: string): string {
    const name = this.#named.get(file) ?? this.#nameFor(resolve(this.#options.root, file));
    this.#named.set(file, name);
    return name;
  }

  #nameFor(called: string): string {
    refuseMissing(called);
    const file = realPath(called);
    const around = { root: reallyAt(this.#options.root), home: reallyAt(this.#options.home) };
    const inside = pathFrom(around.root, file);
    if (inside !== undefined) throw new NotSaved(`${called} points to ${inside} in the project. Use ${inside} instead`);
    const own = this.all
      .filter(({ folder }) => isAround(folder, file))
      .toSorted((a, b) => b.folder.length - a.folder.length)[0];
    const folder = own?.folder ?? folderFor(file, around);
    refuseHidden(file, folder, around);
    const path = pathFrom(folder, file) ?? '';
    const name = nameOutside(own?.name ?? this.#nameNew(folder), path);
    const why = whyUnlisted(name);
    if (why !== undefined) throw new NotSaved(`${file}: ${why}`);
    return name;
  }

  /** Two folders can have one name, and then the second one gets a number. */
  #nameNew(folder: string): string {
    const own = basename(folder).replaceAll(':', '-'); // which only some systems have in names
    const files = this.#options.named().flatMap((place) => outsideFile(place) ?? []);
    for (let n = 1; ; n += 1) {
      const wanted = n > 1 ? `${own} ${n}` : own;
      const its = files.filter((one) => one.folder.toLowerCase() === wanted.toLowerCase());
      const name = its[0]?.folder ?? wanted;
      if (!canBeOutside(name) || !this.#isIt({ name, folder }, its)) continue;
      this.#added.set(name, { name, folder });
      return name;
    }
  }

  /**
   * Whether the project can mean this folder by that name. One that it has already, and this computer doesn't yet, is the same
   * when any of its files is there.
   */
  #isIt({ name, folder }: OutsideFolder, files: readonly { readonly path: string }[]): boolean {
    const here = this.all.find((one) => one.name.toLowerCase() === name.toLowerCase());
    const isNew = files.length === 0 && here === undefined;
    if (isNew) return true;
    return (
      files.slice(0, MANY).some(({ path }) => existsSync(join(folder, path))) && !(here && existsSync(here.folder))
    );
  }
}

/** For a change that names no file outside of the project. */
export const outsideNothing = (root: string): Outside => new Outside({ root, home: root, known: [], named: () => [] });
