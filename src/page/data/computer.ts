/** What Glopper keeps for this computer, which everything that shows it reads from one answer. */
import { useConnection } from './connection.ts';
import type { Gives } from './router.ts';

/** Puts what was just saved into that answer. */
export function useKept() {
  const { ask, queries } = useConnection();
  return async (saved: Partial<Gives<'projects'>>) => {
    await queries.cancelQueries({ queryKey: ask.projects.queryKey() }); // an answer from before
    queries.setQueryData(ask.projects.queryKey({}), (known) => known && { ...known, ...saved });
  };
}
