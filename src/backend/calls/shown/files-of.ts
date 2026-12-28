import type { Now } from '#backend/cache/now.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import { Files } from './files.ts';
import { savedStaged } from './saved.ts';

/** Shows files that a record lists. */
export function filesOf(now: Now, id: string, listed: readonly ListedFile[] = []): Files {
  const record = now.items.named(id);
  return new Files(now, record?.row.folder, listed, { past: () => record && savedStaged(now, record) });
}
