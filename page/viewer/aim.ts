/** What somebody does with the comments on an open file: pointing at a spot, and choosing one of them. */
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Spot } from '#calls/shapes/activity.ts';
import type { Kept } from './kept.ts';
import { DRAFT, type Talk } from './talk.ts';

/** `missed` is after a click beside everything, and `held` once the new comment has its spot. */
type State = 'none' | 'pointing' | 'missed' | 'held';

export interface Aim {
  readonly pointing: boolean;
  readonly missed: boolean;
  /** Starts to point at a spot, or stops. */
  readonly turn: () => void;
  /** Takes a spot, or hears that somebody missed. */
  readonly point: (spot: Spot | undefined) => void;
  readonly chosen: string | undefined;
  readonly choose: (id: string) => void;
  /** What Escape lets go of: pointing first, then the chosen comment, then the spot of the new one. */
  readonly letGo: (() => void) | undefined;
}

export function useAim(talk: Talk | undefined, { side, turnTo }: Pick<Kept, 'side' | 'turnTo'>): Aim {
  const [state, set] = useState<State>('none');
  const shown = talk !== undefined && side === 'comments';
  const pointing = shown && (state === 'pointing' || state === 'missed');
  const chosen = shown ? (state === 'held' ? DRAFT : talk.chosen) : undefined;

  const rest = () => {
    set('none');
    talk?.choose();
  };
  /** Leaving a new comment with nothing written lets go of its spot too. */
  const away = () => {
    rest();
    if (talk?.text.trim() === '') talk.hold();
  };
  useAfter(shown, away);

  const choose = (id: string) => {
    if (id === chosen) {
      away();
      return;
    }
    if (id === DRAFT) {
      rest();
      set('held');
    } else {
      away();
      talk?.choose(id);
    }
    turnTo('comments');
  };
  const point = (spot: Spot | undefined) => {
    set(spot ? 'held' : 'missed');
    if (spot) talk?.hold(spot);
  };
  const turn = () => {
    rest();
    if (!pointing) set('pointing');
  };
  const drop = () => {
    rest();
    talk?.hold();
  };
  const isOld = chosen !== undefined && chosen !== DRAFT;
  const letGo = pointing ? () => set('none') : isOld ? rest : shown && talk.spot ? drop : undefined;
  return { pointing, missed: state === 'missed', turn, point, chosen, choose, letGo };
}

/** Does it once something is no longer so. */
function useAfter(is: boolean, does: () => void) {
  const was = useRef(is);
  const now = useEffectEvent(does);
  useEffect(() => {
    if (was.current && !is) now();
    was.current = is;
  }, [is]);
}
