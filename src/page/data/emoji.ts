/** The emoji somebody has at hand on this computer, and all there are. */
import { useQuery } from '@tanstack/react-query';
import { emoji as call } from '#calls/projects.ts';
import { useKept } from './computer.ts';
import { useConnection } from './connection.ts';
import type { EmojiGroup } from './emoji-list.ts';
import { usePressed } from './pressed.ts';
import type { Gives, Takes } from './router.ts';

/** Those for one click until somebody chooses others. */
export { QUICK as USUAL } from '#calls/projects.ts';

type AtHand = Gives<'projects'>['emoji'];

const handOf = ({ emoji }: Gives<'projects'>): AtHand => emoji;

/** That one was chosen is nothing somebody asked to save. */
function lost({ quick, tone }: Takes<'emoji'>) {
  if (quick) return 'Quick reactions could not be saved';
  return tone === undefined ? undefined : 'Emoji skin tone could not be saved';
}

/** What somebody has just chosen. Which they choose often only Glopper works out. */
function withChosen(atHand: AtHand, ahead: readonly Takes<'emoji'>[]): AtHand {
  const { quick = atHand.quick } = ahead.findLast((one) => one.quick !== undefined) ?? {};
  const { tone = atHand.tone } = ahead.findLast((one) => one.tone !== undefined) ?? {};
  return { ...atHand, quick, tone };
}

/** The tone, those for one click, and that one was chosen are each saved apart. */
const replaces = (one: Takes<'emoji'>, other: Takes<'emoji'>) => Object.keys(other).every((name) => name in one);

export function useEmoji() {
  const { ask, client } = useConnection();
  const { data } = useQuery(ask.projects.queryOptions({}, { select: handOf }));
  const kept = useKept();
  const { ahead, press } = usePressed({
    what: ['emoji'],
    form: call.takes,
    lost,
    save: async (chosen) => kept(await client.emoji.mutate(chosen)),
    replaces,
  });
  return { atHand: data && withChosen(data, ahead), change: (chosen: Takes<'emoji'>) => press(() => chosen) };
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
