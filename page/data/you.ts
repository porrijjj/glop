/** Who somebody is on this computer: the people they can be, how they would look, and how glop is told. */
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useConnection, whyNot } from './connection.ts';

/** Those on the teams of the projects here. Nothing says when one joins, so it asks each time they are shown. */
export const usePeople = () => useQuery(useConnection().ask.people.queryOptions({}, { staleTime: 0 }));

/** The picture of a person with this name, in every color. The last ones stay until the new ones are there. */
export const useFaces = (name: string) =>
  useQuery(useConnection().ask.faces.queryOptions({ name }, { placeholderData: keepPreviousData })).data?.faces;

/** Nothing in a project changes with it, so glop tells no page of it, and this one asks again for all that says who you are. */
export function useBeing() {
  const { ask, queries } = useConnection();
  const { mutate, isPending, error } = useMutation(
    ask.you.mutationOptions({
      onSuccess: async ({ you }) => {
        await queries.cancelQueries({ queryKey: ask.projects.queryKey() }); // an answer from before
        queries.setQueryData(ask.projects.queryKey({}), (known) => known && { ...known, you });
        void queries.invalidateQueries({ queryKey: ask.project.queryKey() });
      },
    }),
  );
  return { be: mutate, sending: isPending, failed: error ? whyNot(error) : undefined };
}
