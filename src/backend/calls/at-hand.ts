/** The emoji that somebody has at hand on this computer. */
import { changeEmoji, emojiOn, type UsedEmoji } from '#backend/files/emoji.ts';
import { QUICK } from '#calls/projects.ts';
import type { All, Does } from './does.ts';
import type { Given } from '#calls/call.ts';

type AtHand = Given<All['emoji']['gives']>['emoji'];

/** Only the latest say what somebody uses now. */
const KEPT = 100;
const OFTEN = 18;

function shown({ quick = [...QUICK], used = [], tone }: UsedEmoji): AtHand {
  const uses = [...Map.groupBy(used.toReversed(), (one) => one)];
  const often = uses.toSorted(([, a], [, b]) => b.length - a.length).slice(0, OFTEN);
  return { quick, often: often.map(([one]) => one), tone: tone ?? null };
}

export const atHand = (home: string): AtHand => shown(emojiOn(home));

export const emoji: Does<'change'>['emoji'] = ({ home }, { quick, used, tone }) =>
  Promise.try(() => {
    const now = changeEmoji(home, ({ tone: last, ...before }) => {
      const next = tone === undefined ? last : tone;
      return {
        ...before,
        ...(quick && { quick }),
        ...(used !== undefined && { used: [...(before.used ?? []), used].slice(-KEPT) }),
        ...(typeof next === 'number' && { tone: next }),
      };
    });
    return { emoji: shown(now) };
  });
