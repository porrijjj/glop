/** Finds the files that records list. Extensions bring some of them, which are always on this computer. */
import { inExtension } from '#backend/files/folders.ts';
import type { Mark } from '#backend/files/look.ts';
import { Disk } from './disk/disk.ts';
import type { NotRead, Storage } from './storage.ts';

export type Listed = Pick<Storage, 'listed' | 'read'>;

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
  return {
    listed: async (places) => {
      const all = new Map<string, Mark | NotRead>();
      for (const [from, some] of Map.groupBy(places, (place) => find(place)[0])) {
        const found = await from?.listed(some.map((place) => find(place)[1]));
        for (const place of some) {
          const file = found?.get(find(place)[1]);
          if (file) all.set(place, file);
        }
      }
      return all;
    },
    read: (place, onPiece) => {
      const [from, own] = find(place);
      return from ? from.read(own, onPiece) : Promise.resolve({ code: 'ENOENT' });
    },
  };
}
