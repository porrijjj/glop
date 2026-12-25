/** A video in the viewer. */
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { z } from 'zod';
import { Deck } from '#page/pieces/deck.ts';
import type { Full, Given, Pin } from '#page/pieces/file-type.ts';
import { Spots, type Box } from '#page/pieces/spots.tsx';
import { useFilm } from './film.ts';

const share = z.number().min(0).max(1);
const place = z.object({
  time: z.number(),
  until: z.number().optional(),
  box: z.tuple([share, share, share, share]).optional(),
});
const seen = z.object({ time: z.number() });
type Place = z.infer<typeof place>;

/** A place on the picture shows a little before its moment and a little after it, in seconds. */
const AROUND = 0.4;
const isAt = ({ time, until = time }: Place, now: number) => now >= time - AROUND && now <= until + AROUND;
/** A comment is never about less than a thousandth of a second. */
const fine = (seconds: number) => Math.round(seconds * 1000) / 1000;

const placesOf = (pins: readonly Pin[]) =>
  pins.flatMap((pin) => {
    const { data } = place.safeParse(pin.spot);
    return data ? [{ pin, place: data }] : [];
  });

/** The comments on the picture of this moment. */
function useNowThere(deck: Deck, places: ReturnType<typeof placesOf>) {
  const [ids, setIds] = useState('');
  useEffect(
    () =>
      deck.follow((now) =>
        setIds(
          places
            .filter((one) => isAt(one.place, now))
            .map(({ pin }) => pin.id)
            .join(' '),
        ),
      ),
    [deck, places],
  );
  const now = new Set(ids.split(' '));
  return places.flatMap(({ pin, place: { box } }) => (box && now.has(pin.id) ? [{ pin, box }] : []));
}

/** It is as large as there is room for, and never larger than it is. */
function Screen({ width, height, children }: { width?: number; height?: number; children: ReactNode }) {
  const room = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (width === undefined || height === undefined) return;
    room.current?.style.setProperty('--wide', String(width));
    room.current?.style.setProperty('--high', String(height));
  }, [width, height]);
  return (
    <div ref={room} className="lens">
      <div className="film">
        <div>{children}</div>
      </div>
    </div>
  );
}

const markOf = (pin: string, { time: from, until }: Place) =>
  until === undefined ? { pin, from } : { pin, from, until };

/** Goes to the moment of the chosen comment, and stays there. */
function useChosen(deck: Deck, chosen: string | undefined, places: ReturnType<typeof placesOf>) {
  const goTo = useEffectEvent((id: string | undefined) => {
    const time = places.find(({ pin }) => pin.id === id)?.place.time;
    if (time === undefined) return;
    deck.pause();
    deck.seek(time);
  });
  useEffect(() => goTo(chosen), [chosen]);
}

export function useFull({ files, frame, pins, chosen, choose, point, before, repeats, near }: Given): Full {
  const [file] = files;
  const [deck] = useState(() => new Deck(seen.safeParse(before).data?.time));
  const { film, still, size, state, hears } = useFilm(file.url, near, (does) => deck.change(does));
  const { playing, seconds } = useSyncExternalStore(deck.changes, deck.now);
  useLayoutEffect(() => (film.current ? deck.open(film.current) : undefined), [deck, film]);
  useEffect(() => deck.repeat(repeats), [deck, repeats]);
  const places = useMemo(() => placesOf(pins), [pins]);
  const spots = useNowThere(deck, places);
  useChosen(deck, chosen, places);

  const tell = point && ((box: Box) => point({ time: fine(deck.at), box: [...box] }));
  const shows = (
    <Screen {...file} {...size}>
      <Spots spots={spots} chosen={chosen} choose={choose} point={tell}>
        {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- nobody has written any for it */}
        <video
          ref={film}
          aria-label={file.name}
          playsInline
          preload="auto"
          onClick={() => (playing ? deck.pause() : deck.play())}
          className="size-full"
          {...hears}
        />
        <canvas ref={still} hidden className="pointer-events-none absolute inset-0 size-full" />
      </Spots>
    </Screen>
  );
  return {
    view: frame([{ state, shows, measured: { ...size, ...(seconds > 0 && { seconds }) } }]),
    player: {
      seconds: seconds || (file.seconds ?? 0),
      playing,
      play: deck.play,
      pause: deck.pause,
      seek: deck.seek,
      follow: deck.follow,
      marks: places.map(({ pin, place: at }) => markOf(pin.id, at)),
      repeat: 'gap',
      spotAt: (time, until) => (until === undefined ? { time } : { time, until }),
    },
    seen: () => ({ time: deck.at }),
  };
}
