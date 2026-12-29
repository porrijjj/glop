/** The emoji somebody has at hand on this computer, and all there are. */
import { useMutation, useQuery } from '@tanstack/react-query';
import { untilOver, useConnection, whyNot } from './connection.ts';
import type { EmojiGroup } from './emoji-list.ts';
import type { Gives } from './router.ts';

/** Those for one click until somebody chooses others. */
export { QUICK as USUAL } from '#calls/projects.ts';

type AtHand = Gives<'projects'>['emoji'];

const handOf = ({ emoji }: Gives<'projects'>): AtHand => emoji;

/** `failed` is why the last change was not saved. */
export function useEmoji() {
  const { ask, queries } = useConnection();
  const { data } = useQuery(ask.projects.queryOptions({}, { select: handOf }));
  const { mutateAsync, error } = useMutation(
    ask.emoji.mutationOptions({
      onSuccess: async ({ emoji }) => {
        await queries.cancelQueries({ queryKey: ask.projects.queryKey() }); // an answer from before
        queries.setQueryData(ask.projects.queryKey({}), (known) => known && { ...known, emoji });
      },
    }),
  );
  return { atHand: data, change: untilOver(mutateAsync), failed: error ? whyNot(error) : undefined };
}

const KEY = ['every emoji'];

/** Those this computer can draw, more of them from one moment to the next until all are there. */
export function useEveryEmoji() {
  const { queries } = useConnection();
  const { data, error } = useQuery<readonly EmojiGroup[]>({
    queryKey: KEY,
    queryFn: async () => {
      const { emojiHere } = await import('./emoji-list.ts');
      let groups: readonly EmojiGroup[] = [];
      for await (groups of emojiHere()) queries.setQueryData(KEY, groups);
      return groups;
    },
    retry: false, // it asks again the next time somebody opens them
    structuralSharing: false,
    staleTime: Infinity,
    gcTime: Infinity,
    meta: { told: true }, // where they would be
  });
  return { groups: data, failed: error !== null };
}
