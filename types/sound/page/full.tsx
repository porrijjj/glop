/** A sound in the viewer: its wave, which is also its time bar. */
import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { z } from 'zod';
import type { Cover } from '#calls/shapes/files.ts';
import type { Full, Given, Pin } from '#page/pieces/file-type.ts';
import { Loading } from '#page/pieces/loading.tsx';
import { PinButton } from '#page/pieces/spots.tsx';
import { TimeBar, type Mark } from '#page/pieces/time-bar.tsx';
import { waveOf } from './more.ts';
import { Voice } from './voice.ts';

const place = z.object({ time: z.number(), until: z.number().optional() });
const seen = z.object({ time: z.number() });

const spotAt = (time: number, until?: number) => (until === undefined ? { time } : { time, until });

function marksOf(pins: readonly Pin[], chosen: string | undefined, choose: (pin: string) => void): Mark[] {
  return pins.flatMap((pin) => {
    const { data } = place.safeParse(pin.spot);
    if (!data) return [];
    const isChosen = pin.id === chosen;
    const button = <PinButton pin={pin} chosen={isChosen} choose={choose} />;
    const mark = { id: pin.id, chosen: isChosen, pin: button, from: data.time };
    return [data.until === undefined ? mark : { ...mark, until: data.until }];
  });
}

/** Plays from the chosen comment, up to the end of a stretch. The one that is open from the start and a new one stay quiet. */
function useChosen({ deck }: Voice, { chosen, pins }: Given): void {
  const first = useRef(true);
  const goTo = useEffectEvent((id: string | undefined) => {
    const pin = pins.find((one) => one.id === id);
    const { data } = place.safeParse(pin?.spot);
    if (!data) return;
    deck.pause();
    if (first.current || pin?.isNew === true) deck.seek(data.time);
    else deck.play(data.time, data.until);
  });
  useEffect(() => {
    goTo(chosen);
    first.current = false;
  }, [chosen]);
}

function useVoice({ files: [file], before, repeats, load, near }: Given): Voice {
  const [voice] = useState(() => new Voice(seen.safeParse(before).data?.time));
  useEffect(() => (near ? voice.open() : undefined), [voice, near]);
  const show = useEffectEvent((url: NonNullable<Cover['url']>) => voice.show({ ...file, url }, load));
  useEffect(() => {
    if (near && file.url !== undefined) show(file.url);
  }, [file.url, near]);
  useEffect(() => voice.repeat(repeats), [voice, repeats]);
  return voice;
}

export function useFull(given: Given): Full {
  const { files, frame, pins, chosen, choose, point } = given;
  const [file] = files;
  const voice = useVoice(given);
  const { deck } = voice;
  const { state, repeat } = useSyncExternalStore(voice.changes, voice.now);
  const { playing, seconds: heard } = useSyncExternalStore(deck.changes, deck.now);
  useChosen(voice, given);

  const seconds = heard || (file.seconds ?? 0);
  const wave = useMemo(() => waveOf(file.more), [file.more]);
  const shows = (
    <div className="relative flex min-h-wave size-full bg-deep py-5">
      <TimeBar
        seconds={seconds}
        follow={deck.follow}
        seek={deck.seek}
        letGo={deck.play}
        wave={wave}
        marks={marksOf(pins, chosen, choose)}
        {...(point && { point: (from, until) => point(spotAt(from, until)) })}
      />
      <Loading loading={state === 'coming'} icon="sound" clear>
        {null}
      </Loading>
    </div>
  );
  return {
    // Its wave is there before the sound is, so the viewer has nothing to lay over it
    view: frame([
      { shows, state: state === 'damaged' ? 'damaged' : 'there', measured: heard > 0 ? { seconds: heard } : {} },
    ]),
    player: {
      seconds,
      playing,
      play: deck.play,
      pause: deck.pause,
      seek: deck.seek,
      follow: deck.follow,
      marks: [], // they stand on the wave
      spotAt,
      ...(repeat && { repeat }),
    },
    seen: () => ({ time: deck.at }),
  };
}
