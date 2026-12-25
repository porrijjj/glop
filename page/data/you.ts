/** Tells glop who somebody is, once for every project on this computer. */
import { useMutation } from '@tanstack/react-query';
import { useConnection } from './connection.ts';

/** Nothing in a project changes with it, so glop tells no page of it, and this one asks each project again. */
export function useBeing() {
  const { ask, queries } = useConnection();
  const { mutate, isPending, error } = useMutation(
    ask.you.mutationOptions({
      onSuccess: () => queries.invalidateQueries({ queryKey: ask.project.queryKey() }),
    }),
  );
  return { be: (as: string) => mutate({ as }), sending: isPending, failed: error?.message };
}
