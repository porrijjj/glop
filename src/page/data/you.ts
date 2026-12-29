/** Who somebody is on this computer: the people they can be, how they would look, and how Glopper is told. */
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useKept } from './computer.ts';
import { useConnection, whyNot } from './connection.ts';

/** Those on the teams of the projects here. Nothing says when one joins, so it asks each time they are shown. */
export const usePeople = () => useQuery(useConnection().ask.people.queryOptions({}, { staleTime: 0 }));

/** The picture of a person with this name, in every color. The last ones stay until the new ones are there. */
export const useFaces = (name: string) =>
  useQuery(useConnection().ask.faces.queryOptions({ name }, { placeholderData: keepPreviousData })).data?.faces;

/** Changes who you are, or how you look. */
export function useBeing() {
  const { ask } = useConnection();
  const kept = useKept();
  const { mutate, isPending, error } = useMutation(ask.you.mutationOptions({ onSuccess: kept }));
  return { be: mutate, sending: isPending, failed: error ? whyNot(error) : undefined };
}
