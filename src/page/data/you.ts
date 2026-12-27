/** Who somebody is on this computer: the people they can be, how they would look, and how Glopper is told. */
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useConnection, whyNot } from './connection.ts';

/** Those on the teams of the projects here. Nothing says when one joins, so it asks each time they are shown. */
export const usePeople = () => useQuery(useConnection().ask.people.queryOptions({}, { staleTime: 0 }));

/** The picture of a person with this name, in every color. The last ones stay until the new ones are there. */
export const useFaces = (name: string) =>
  useQuery(useConnection().ask.faces.queryOptions({ name }, { placeholderData: keepPreviousData })).data?.faces;

/** What says something about a project comes from one version of it. Updates and libraries don't, and would ask websites. */
const isOfVersion = (data: unknown) => typeof data === 'object' && data !== null && 'version' in data;

/** Who you are is part of no project, so Glopper tells no page of it, and this one asks again for all that can say it or filter by it. */
export function useBeing() {
  const { ask, queries } = useConnection();
  const { mutate, isPending, error } = useMutation(
    ask.you.mutationOptions({
      onSuccess: async ({ you }) => {
        await queries.cancelQueries({ queryKey: ask.projects.queryKey() }); // an answer from before
        queries.setQueryData(ask.projects.queryKey({}), (known) => known && { ...known, you });
        queries.removeQueries({ queryKey: ['more'] }); // they are for one version, which is still the same
        void queries.invalidateQueries({ predicate: ({ state }) => isOfVersion(state.data) });
      },
    }),
  );
  return { be: mutate, sending: isPending, failed: error ? whyNot(error) : undefined };
}
