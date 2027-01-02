/** Finds the files that records list. Some aren't in the project: extensions bring them, or they are in folders outside of it. */
import { type Folders, foldersFor } from '#backend/files/folders.ts';
import { Disk } from './disk/disk.ts';
import { type Listed, NOWHERE, outsideDisk } from './disk/outside.ts';
import { storageOf } from './storage-of.ts';

export type { Listed } from './disk/outside.ts';

interface All {
  readonly storage: Listed;
  /** The folder of the project. */
  readonly root: string;
  readonly installed: Parameters<typeof foldersFor>[0];
}
/** Every file that the records of a project can list. */
export const everyFile = ({ storage, root, installed }: All): Listed =>
  withBrought(storage, foldersFor(installed, root));

/** The same for whoever only knows the folder of the project. */
export const filesAt = (root: string, installed: All['installed']): Listed =>
  everyFile({ storage: storageOf(root), root, installed });

/** What has a file, and what that calls it. None for one of an extension that isn't here. */
type Found = readonly [Listed | undefined, string];

/** Asks whatever has each of these files for its own ones, all at once. */
async function each<Of>(
  places: readonly string[],
  find: (place: string) => Found,
  ask: (from: Listed, own: readonly string[]) => Promise<ReadonlyMap<string, Of>>,
): Promise<Map<string, Of>> {
  const all = new Map<string, Of>();
  const asked = Array.from(
    Map.groupBy(places, (place) => find(place)[0]),
    async ([from, some]) => {
      if (!from) return;
      const own = some.map((place) => find(place)[1]);
      const found = await ask(from, own);
      some.forEach((place, at) => {
        const file = found.get(own[at] ?? '');
        if (file !== undefined) all.set(place, file);
      });
    },
  );
  await Promise.all(asked);
  return all;
}

export function withBrought(storage: Listed, folders: Pick<Folders, 'find'>): Listed {
  const disks = new Map<string | undefined, Listed>([[undefined, NOWHERE]]);
  const diskOf = (folder: string | undefined, make: (folder: string) => Listed): Listed => {
    const disk = disks.get(folder) ?? make(folder ?? '');
    disks.set(folder, disk);
    return disk;
  };
  const find = (place: string): Found => {
    const lies = folders.find(place);
    if (!lies) return [storage, place];
    const { folder, path, isOutside } = lies;
    if (isOutside) return [diskOf(folder, outsideDisk), path];
    return [folder === undefined ? undefined : diskOf(folder, (own) => new Disk(own)), path];
  };
  return {
    listed: (places) => each(places, find, (from, own) => from.listed(own)),
    real: (places) => each(places, find, (from, own) => from.real(own)),
    places: async (places) => {
      const found = await each(places, find, (from, own) => from.places(own));
      return new Map(
        Array.from(found, ([place, real]) => {
          const before = place.slice(0, place.length - find(place)[1].length);
          return [place, typeof real === 'string' ? before + real : real];
        }),
      );
    },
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
