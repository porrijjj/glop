/** Finds how each type of file looks. Its code is loaded with the first file of that type. */
import { useEffect, useState } from 'react';
import type { FileType } from '#page/pieces/file-type.ts';

const own = import.meta.glob<{ default: FileType }>('../../types/*/page.tsx');
const loading = new Map<string, Promise<FileType | undefined>>();

const load = async (id: string) => {
  const found = await own[`../../types/${id}/page.tsx`]?.();
  return found?.default;
};

/** The same promise each time, so `use` can wait for it. Nothing for a type that only glop's backend knows. */
export function lookOf(id: string): Promise<FileType | undefined> {
  const known = loading.get(id);
  if (known) return known;
  const look = load(id);
  loading.set(id, look);
  look.catch(() => loading.delete(id)); // the next file of this type tries again
  return look;
}

/** The same for what doesn't wait: `isKnown` says whether it is there yet. Nothing else tells when it can't be loaded. */
export function useLook(id: string | null | undefined) {
  const [found, setFound] = useState<{ id: string; look?: FileType | undefined }>();
  useEffect(() => {
    let isWanted = true;
    if (typeof id === 'string') {
      const know = (look?: FileType) => isWanted && setFound({ id, look });
      lookOf(id).then(know, () => know());
    }
    return () => {
      isWanted = false;
    };
  }, [id]);
  const isKnown = typeof id !== 'string' || found?.id === id;
  return { isKnown, look: isKnown ? found?.look : undefined };
}
