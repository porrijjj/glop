/** Tells glop which user somebody is on this computer. */
import { useMutation } from '@tanstack/react-query';
import { useConnection } from './connection.ts';
import { useProject } from './project.ts';

/** Nothing in the project changes with it, so glop tells no page of it, and this one has to remember. */
export function useBeing() {
  const { id: project } = useProject();
  const { ask, queries } = useConnection();
  const { mutate, isPending, error } = useMutation(
    ask.you.mutationOptions({
      onSuccess: ({ you }) => {
        queries.setQueryData(ask.project.queryKey({ project }), (setup) => setup && { ...setup, you });
      },
    }),
  );
  return { be: (name: string) => mutate({ project, name }), sending: isPending, failed: error?.message };
}
