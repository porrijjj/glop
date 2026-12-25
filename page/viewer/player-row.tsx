/** The row under a file that plays: play and pause, how far it is, the time, and whether it starts over at its end. */
import { useEffect, useRef } from 'react';
import { Button } from '#page/pieces/button.tsx';
import { sayClock } from '#page/pieces/clock.ts';
import type { Pin, Player } from '#page/pieces/file-type.ts';
import { Choose } from '#page/pieces/menu.tsx';
import { PlayButton } from '#page/pieces/play-button.tsx';
import { PinButton } from '#page/pieces/spots.tsx';
import { TimeBar } from '#page/pieces/time-bar.tsx';
import type { Aim } from './aim.ts';

interface Props {
  player: Player;
  pins: readonly Pin[];
  aim: Aim;
  repeats: boolean;
  turnRepeat: () => void;
}

export function PlayerRow({ player, pins, aim, repeats, turnRepeat }: Props) {
  const { seconds, playing, play, pause, seek, follow, marks, spotAt, clips, repeat } = player;
  const { chosen, choose, pointing, point } = aim;
  const marked = marks.flatMap(({ pin: id, from, until }) => {
    const pin = pins.find((one) => one.id === id);
    if (!pin) return [];
    const isChosen = id === chosen;
    const button = <PinButton pin={pin} chosen={isChosen} choose={choose} />;
    return [{ id, chosen: isChosen, pin: button, from, ...(until !== undefined && { until }) }];
  });
  return (
    <div className="relative on-top flex flex-none items-center gap-3 bg-raised px-3 py-2 text-2">
      <PlayButton does={playing ? 'pause' : 'play'} press={() => (playing ? pause() : play())} />
      <TimeBar
        seconds={seconds}
        follow={follow}
        seek={seek}
        marks={marked}
        {...(pointing && { point: (from, until) => point(spotAt(from, until)) })}
      />
      <Clock seconds={seconds} follow={follow} />
      {repeat === 'never' ? (
        <span className="text-soft">Too large to repeat</span>
      ) : (
        <Button
          look="plain"
          icon="repeat"
          label={repeat === 'gap' ? 'Repeat. The browser may leave a short gap.' : 'Repeat'}
          on={repeats}
          onClick={turnRepeat}
        />
      )}
      {clips && clips.names.length > 1 && (
        <Choose
          name="Animation"
          options={clips.names.map((id) => ({ id, name: id === '' ? 'Animation' : id }))}
          picked={clips.now}
          onPick={clips.choose}
        />
      )}
    </div>
  );
}

/** It writes the time itself, since drawing the row again many times a second would be too much. */
function Clock({ seconds, follow }: Pick<Player, 'seconds' | 'follow'>) {
  const words = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      follow((now) => {
        if (words.current) words.current.textContent = `${sayClock(now)} / ${sayClock(seconds)}`;
      }),
    [follow, seconds],
  );
  return <span ref={words} className="text-3 whitespace-nowrap text-soft tabular-nums" />;
}
