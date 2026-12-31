/** The same for `sample-shut.ts`. */
import { keptAt } from './kept.ts';

export function shut(root: string, named: string): () => void {
  const [kept] = keptAt(root) ?? [];
  if (!kept) throw new Error(`${root} is not in memory`);
  kept.shut.set(named, 'EACCES');
  return () => {
    kept.shut.delete(named);
  };
}
