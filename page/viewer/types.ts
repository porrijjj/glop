/** Finds how each type of file looks. Its code is loaded with the first file of that type. */
import type { FileType } from '#page/pieces/file-type.ts';

const own = import.meta.glob<{ default: FileType }>('../../types/*/page.tsx');
const loading = new Map<string, Promise<FileType | undefined>>();

const load = async (id: string) => {
  const found = await own[`../../types/${id}/page.tsx`]?.();
  return found?.default;
};

/** The same promise each time, so `use` can wait for it. Nothing for a type that only glop's backend knows. */
export function lookOf(id: string): Promise<FileType | undefined> {
  const look = loading.get(id) ?? load(id);
  loading.set(id, look);
  return look;
}
