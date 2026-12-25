/** A sound on a card and in a text. It is played there, and always from its start. */
import { useEffect, useEffectEvent, useMemo, useState, useSyncExternalStore, type ComponentProps } from 'react';
import { Absent } from '#page/pieces/absent.tsx';
import { sayClock } from '#page/pieces/clock.ts';
import type { FileType } from '#page/pieces/file-type.ts';
import { PlayButton } from '#page/pieces/play-button.tsx';
import { TimeBar } from '#page/pieces/time-bar.tsx';
import { waveOf } from './more.ts';
import { Voice } from './voice.ts';

type Props = Omit<ComponentProps<NonNullable<FileType['Small']>>, 'broken'> & { broken?: () => void };

/** A new save is another sound. */
export const Small = (props: Props) => <OneSound key={props.file.url} {...props} />;

function OneSound({ file, load, broken }: Props) {
  const [voice] = useState(() => new Voice());
  const { deck } = voice;
  const { name, link, more } = file;
  useEffect(() => voice.open(), [voice]);
  // Only its website knows how long it is and whether it is still there. Any other is loaded once somebody plays it
  const ask = useEffectEvent(() => voice.need(file, load));
  useEffect(() => {
    if (link !== undefined) ask();
  }, [link]);
  const { state } = useSyncExternalStore(voice.changes, voice.now);
  const fail = useEffectEvent(() => broken?.());
  useEffect(() => {
    if (state === 'damaged') fail();
  }, [state]);
  const { playing, seconds: heard } = useSyncExternalStore(deck.changes, deck.now);
  const wave = useMemo(() => waveOf(more), [more]);
  const seconds = heard || (file.seconds ?? 0);
  if (state === 'damaged') return <Absent says="Unreadable file" name={name} bad />;

  const play = () => {
    voice.need(file, load);
    deck.play();
  };
  const stop = () => {
    deck.pause();
    deck.seek(0);
  };
  return (
    <div className="above size-full py-2">
      <TimeBar small seconds={seconds} follow={deck.follow} seek={deck.seek} letGo={play} wave={wave} />
      <span className="absolute bottom-2 left-2">
        <PlayButton does={playing ? 'stop' : 'play'} name={name} press={playing ? stop : play} />
      </span>
      {seconds > 0 && (
        <span className="pointer-events-none absolute right-2 bottom-2 rounded-1 bg-label px-1 text-1 text-over">
          {sayClock(seconds)}
        </span>
      )}
    </div>
  );
}

export const Inline = (props: ComponentProps<FileType['Inline']>) => (
  <div className="relative h-sound overflow-hidden rounded-2 bg-deep">
    <Small {...props} />
  </div>
);
