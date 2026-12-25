/** What a file was made from and with, its own and what came along with the files it was made from. It never judges a license. */
import type { ListedFile } from '#backend/rules/shapes.ts';
import type { Given } from '#calls/call.ts';
import type { file } from '#calls/shapes/files.ts';

type Shown = Given<typeof file>['info']['sources'][number];
type Origin = Exclude<NonNullable<ListedFile['sources']>, 'none'>[number];
export type Recorded = Pick<ListedFile, 'name' | 'sources' | 'tools' | 'properties'>;
type Kind = 'sources' | 'tools';

export const ORIGINS = ['sources', 'tools'] as const;

const written = (file: Recorded, kind: Kind): readonly Origin[] => {
  const own = file[kind];
  return own === undefined || own === 'none' ? [] : own;
};

export const baseOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

/** `known` is what is recorded about each file by its path. `placeOf` says where one is in the project, and `isThere` if it is. */
export class Origins {
  readonly #known: ReadonlyMap<string, Recorded>;
  readonly #placeOf: (path: string) => string;
  readonly #isThere: (path: string) => boolean;

  constructor(
    known: ReadonlyMap<string, Recorded>,
    placeOf: (path: string) => string,
    isThere: (path: string) => boolean,
  ) {
    this.#known = known;
    this.#placeOf = placeOf;
    this.#isThere = isThere;
  }

  #nameOf = (path: string): string => this.#known.get(path)?.name ?? baseOf(path);

  /** What nobody wrote down about it. */
  #lacking({ path, author, license }: Origin, kind: Kind): string[] {
    const file = path === undefined ? undefined : this.#known.get(path);
    if (path !== undefined) return ORIGINS.filter((one) => file?.[one] === undefined);
    if (kind === 'tools') return [];
    return [...(author === undefined ? ['author'] : []), ...(license ? [] : ['license'])];
  }

  #license({ copy, ...given }: NonNullable<Origin['license']>): NonNullable<Shown['license']> {
    if (copy === undefined) return given;
    return { ...given, copy: this.#placeOf(copy), ...(!this.#isThere(copy) && { missing: true }) };
  }

  #shown(origin: Origin, kind: Kind): Shown {
    const { name, path, license, ...given } = origin;
    const lacking = this.#lacking(origin, kind);
    return {
      name: name ?? this.#nameOf(path ?? ''),
      ...given,
      ...(license && { license: this.#license(license) }),
      ...(path !== undefined && { file: this.#placeOf(path) }),
      ...(lacking.length > 0 && { unrecorded: lacking }),
    };
  }

  /** Whatever a tool was made from only helped to make this file, so it stays with the tools. */
  of(file: Recorded): Record<Kind, Shown[]> {
    const all: Record<Kind, Map<string, { row: Shown; from: Set<string> | undefined }>> = {
      sources: new Map(),
      tools: new Map(),
    };
    const seen = new Set<string>();

    const add = (origin: Origin, kind: Kind, brought?: string) => {
      const row = this.#shown(origin, kind);
      const key = JSON.stringify(row);
      const same = all[kind].get(key);
      if (!same) all[kind].set(key, { row, from: brought === undefined ? undefined : new Set([brought]) });
      else if (brought === undefined) same.from = undefined;
      else same.from?.add(brought);
    };
    const walk = (own: Recorded, into: Kind, brought?: string) => {
      for (const each of ['tools', 'sources'] as const)
        // its own tools come before those that came along
        for (const origin of written(own, each)) {
          const kind = into === 'tools' ? 'tools' : each;
          add(origin, kind, brought);
          const { path } = origin;
          if (path === undefined || seen.has(`${kind}/${path}`)) continue;
          seen.add(`${kind}/${path}`);
          walk(this.#known.get(path) ?? {}, kind, this.#nameOf(path));
        }
    };

    walk(file, 'sources');
    const rowsOf = (kind: Kind) =>
      Array.from(all[kind].values(), ({ row, from }) => ({ ...row, ...(from && { from: [...from] }) }));
    return { sources: rowsOf('sources'), tools: rowsOf('tools') };
  }
}
