/** Finds the files that records list. Extensions bring some of them, which are always on this computer. */
import { inExtension } from '#backend/files/folders.ts';
import { Disk } from './disk/disk.ts';
import type { Storage } from './storage.ts';

export type Listed = Pick<Storage, 'listed' | 'open' | 'read' | 'real'>;

export function withBrought(
  storage: Listed,
  extensions: readonly { readonly id: string; readonly folder: string }[],
): Listed {
  const disks = new Map(extensions.map(({ id, folder }) => [id, new Disk(folder)]));
  /** What has it, and what that calls it. None for one of an extension that isn't here. */
  const find = (place: string): readonly [Listed | undefined, string] => {
    const inside = inExtension(place);
    if (inside === undefined) return [storage, place];
    const [id = '', ...names] = inside.split('/');
    return [disks.get(id), names.join('/')];
  };
  /** Asks each for its own files. */
  const each = async <Of>(
    places: readonly string[],
    ask: (from: Listed, own: readonly string[]) => Promise<ReadonlyMap<string, Of>>,
  ): Promise<ReadonlyMap<string, Of>> => {
    const all = new Map<string, Of>();
    for (const [from, some] of Map.groupBy(places, (place) => find(place)[0])) {
      if (!from) continue;
      const found = await ask(
        from,
        some.map((place) => find(place)[1]),
      );
      for (const place of some) {
        const file = found.get(find(place)[1]);
        if (file !== undefined) all.set(place, file);
      }
    }
    return all;
  };
  return {
    listed: (places) => each(places, (from, own) => from.listed(own)),
    real: (places) => each(places, (from, own) => from.real(own)),
    open: (place) => {
      const [from, own] = find(place);
      return from ? from.open(own) : Promise.resolve({ code: 'ENOENT' });
    },
    read: (place, onPiece) => {
      const [from, own] = find(place);
      return from ? from.read(own, onPiece) : Promise.resolve({ code: 'ENOENT' });
    },
  };
}
