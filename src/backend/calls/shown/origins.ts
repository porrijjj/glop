/** What a file was made from and with, its own and what came along with the files it was made from. It never judges a license. */
import type { ListedFile } from '#backend/rules/shapes.ts';
import type { Given } from '#calls/call.ts';
import type { file } from '#calls/shapes/files.ts';
import type { StagedHere } from './saved.ts';

type Shown = Given<typeof file>['info']['sources'][number];
export type Origin = Exclude<NonNullable<ListedFile['sources']>, 'none'>[number];
export type Recorded = Pick<ListedFile, 'name' | 'sources' | 'tools' | 'properties'>;
type Kind = 'sources' | 'tools';

export const ORIGINS = ['sources', 'tools'] as const;

const written = (file: Recorded, kind: Kind): readonly Origin[] => {
  const own = file[kind];
  return own === undefined || own === 'none' ? [] : own;
};

export const baseOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

const nameOf = ({ file, path, isThere }: Named): string => file?.name ?? (isThere ? baseOf(path) : path);

/** The record that lists the files, which can be made from some that it no longer has. */
export type Past = Pick<StagedHere, 'ever' | 'files' | 'below'>;

/** A file that another one was made from or with. */
export interface Named {
  /** What it is called now. */
  readonly path: string;
  /** What was recorded about it then. None when nobody knows. */
  readonly file: Recorded | undefined;
  /** Whether what is at its path is still what it was. */
  readonly isThere: boolean;
  /** What became of it since. */
  readonly state?: NonNullable<Shown['state']>;
  /** What the record that has it was made from, when that is another one, such as the one below a fork. */
  readonly of?: Origins;
}

/** `find` gives the file that a source or a tool names. `placeOf` says where a path is in the project, and `isThere` if it is. */
export class Origins {
  readonly #find: (origin: Origin, path: string) => Named;
  readonly #placeOf: (path: string) => string;
  readonly #isThere: (path: string) => boolean;

  constructor(
    find: (origin: Origin, path: string) => Named,
    placeOf: (path: string) => string,
    isThere: (path: string) => boolean,
  ) {
    this.#find = find;
    this.#placeOf = placeOf;
    this.#isThere = isThere;
  }

  /** What nobody wrote down about it. */
  #lacking({ author, license }: Origin, kind: Kind, named: Named | undefined): string[] {
    if (named) return named.file ? ORIGINS.filter((one) => named.file?.[one] === undefined) : [];
    if (kind === 'tools') return [];
    return [...(author === undefined ? ['author'] : []), ...(license ? [] : ['license'])];
  }

  #license({ copy, ...given }: NonNullable<Origin['license']>): NonNullable<Shown['license']> {
    if (copy === undefined) return given;
    return { ...given, copy: this.#placeOf(copy), ...(!this.#isThere(copy) && { missing: true }) };
  }

  #shown(origin: Origin, kind: Kind, named: Named | undefined): Shown {
    const { of = this } = named ?? {};
    const { name, path: _, license, ...given } = origin;
    const lacking = this.#lacking(origin, kind, named);
    return {
      name: name ?? (named ? nameOf(named) : ''),
      ...given,
      ...(license && { license: this.#license(license) }),
      // Nothing newer passes for it
      ...(named?.isThere === true && { file: of.#placeOf(named.path) }),
      ...(named?.state && { state: named.state }),
      ...(lacking.length > 0 && { unrecorded: lacking }),
    };
  }

  /** Whatever a tool was made from only helped to make this file, so it stays with the tools. */
  of(file: Recorded): Record<Kind, Shown[]> {
    const all: Record<Kind, Map<string, { row: Shown; from: Set<string> | undefined }>> = {
      sources: new Map(),
      tools: new Map(),
    };
    const seen = { sources: new Set<Recorded>(), tools: new Set<Recorded>() };

    const add = (whose: Origins, origin: Origin, kind: Kind, named?: Named, brought?: string) => {
      const row = whose.#shown(origin, kind, named);
      const key = JSON.stringify(row);
      const same = all[kind].get(key);
      if (!same) all[kind].set(key, { row, from: brought === undefined ? undefined : new Set([brought]) });
      else if (brought === undefined) same.from = undefined;
      else same.from?.add(brought);
    };
    const walk = (whose: Origins, own: Recorded, into: Kind, brought?: string) => {
      for (const each of ['tools', 'sources'] as const)
        // its own tools come before those that came along
        for (const origin of written(own, each)) {
          const kind = into === 'tools' ? 'tools' : each;
          const named = origin.path === undefined ? undefined : whose.#find(origin, origin.path);
          add(whose, origin, kind, named, brought);
          if (!named?.file || seen[kind].has(named.file)) continue;
          seen[kind].add(named.file);
          walk(named.of ?? whose, named.file, kind, nameOf(named));
        }
    };

    walk(this, file, 'sources');
    const rowsOf = (kind: Kind) =>
      Array.from(all[kind].values(), ({ row, from }) => ({ ...row, ...(from && { from: [...from] }) }));
    return { sources: rowsOf('sources'), tools: rowsOf('tools') };
  }
}
