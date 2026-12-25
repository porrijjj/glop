/** A sound on a card and in a text. It is played there, and always from its start. */
import { useEffect, useEffectEvent, useMemo, useState, useSyncExternalStore, type ComponentProps } from 'react';
import { useFailed } from '#page/pieces/again.ts';
import { sayClock } from '#page/pieces/clock.ts';
import type { FileType } from '#page/pieces/file-type.ts';
import { PlayButton } from '#page/pieces/play-button.tsx';
import { Badge } from '#page/pieces/thumb.tsx';
import { TimeBar } from '#page/pieces/time-bar.tsx';
import { waveOf } from './more.ts';
import { Voice } from './voice.ts';

type Props = ComponentProps<NonNullable<FileType['Small']>>;

/** A new save is another sound. */
export const Small = (props: Props) => <OnCard key={props.file.url} {...props} />;
export const Row = (props: Props) => <InRow key={props.file.url} {...props} />;

function useSound({ file, load, broken }: Props) {
  const [voice] = useState(() => new Voice());
  const { deck } = voice;
  const { link, more } = file;
  useEffect(() => voice.open(), [voice]);
  // Only its website knows how long it is and whether it is still there. Any other is loaded once somebody plays it
  const ask = useEffectEvent(() => voice.need(file, load));
  useEffect(() => {
    if (link !== undefined) ask();
  }, [link]);
  const { state } = useSyncExternalStore(voice.changes, voice.now);
  useFailed(state === 'damaged', broken);
  const { playing, seconds: heard } = useSyncExternalStore(deck.changes, deck.now);
  const wave = useMemo(() => waveOf(more), [more]);
  const seconds = heard || (file.seconds ?? 0);

  const play = () => {
    voice.need(file, load);
    deck.play();
  };
  const stop = () => {
    deck.pause();
    deck.seek(0);
  };
  return {
    seconds,
    bar: <TimeBar small seconds={seconds} follow={deck.follow} seek={deck.seek} letGo={play} wave={wave} />,
    button: { does: playing ? 'stop' : 'play', name: file.name, press: playing ? stop : play },
  } as const;
}

function InRow(props: Props) {
  const { bar, button } = useSound(props);
  return (
    <div className="size-full py-1">
      {bar}
      <PlayButton fills {...button} />
    </div>
  );
}

function OnCard(props: Props) {
  const { seconds, bar, button } = useSound(props);
  return (
    <div className="above size-full py-2">
      {bar}
      <span className="absolute bottom-2 left-2 z-beside">
        <PlayButton {...button} />
      </span>
      {seconds > 0 && <Badge>{sayClock(seconds)}</Badge>}
    </div>
  );
}

export const Inline = (props: ComponentProps<FileType['Inline']>) => (
  <div className="relative h-sound overflow-hidden rounded-2 bg-deep">
    <Small {...props} />
  </div>
);
