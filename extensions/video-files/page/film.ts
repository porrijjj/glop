/** The browser's own player of a video, with what glopper needs of it. */
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import type { Pane } from '#page/for-extensions.ts';

/** Gives back the file and all the memory it took. */
export function letGo(film: HTMLVideoElement): void {
  film.pause();
  film.removeAttribute('src');
  film.load();
}

/** Whether there is anything to see yet. */
const isSeen = (film: HTMLVideoElement): boolean => film.readyState >= film.HAVE_CURRENT_DATA;

/** Copies what it shows now. */
export function copy(film: HTMLVideoElement, to: HTMLCanvasElement | OffscreenCanvas, most = Infinity): void {
  const { videoWidth: width, videoHeight: height } = film;
  const by = Math.min(1, most / Math.max(width, height));
  to.width = Math.round(width * by);
  to.height = Math.round(height * by);
  const paper = to instanceof OffscreenCanvas ? to.getContext('2d') : to.getContext('2d');
  paper?.drawImage(film, 0, 0, to.width, to.height);
}

interface Film {
  film: RefObject<HTMLVideoElement | null>;
  /** The last picture of an earlier save, until the new one is there. */
  still: RefObject<HTMLCanvasElement | null>;
  state: Pane['state'];
  /** Once the browser knows it. */
  size: { readonly width: number; readonly height: number } | undefined;
  /** What the element has to hear. */
  hears: { onLoadedMetadata: () => void; onLoadedData: () => void; onError: () => void };
}

/** `change` surrounds what makes the player begin anew. */
export function useFilm(url: string | undefined, near: boolean, change: (does: () => void) => void): Film {
  const film = useRef<HTMLVideoElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const [isThere, setThere] = useState(false);
  const [damaged, setDamaged] = useState<string>();
  const [size, setSize] = useState<Film['size']>();
  const load = useEffectEvent((from: string) => {
    const { current: player } = film;
    if (!player) return;
    if (still.current && isSeen(player)) {
      copy(player, still.current);
      still.current.hidden = false;
    }
    change(() => {
      player.src = from;
    });
  });
  useEffect(() => {
    if (url !== undefined && near) load(url);
  }, [url, near]);
  useEffect(() => {
    const { current: player } = film;
    if (!near || !player) return () => {};
    return () => {
      letGo(player);
      setThere(false);
    };
  }, [near]);
  return {
    film,
    still,
    size,
    state: url !== undefined && damaged === url ? 'damaged' : isThere ? 'there' : {},
    hears: {
      onLoadedMetadata: () => {
        if (film.current) setSize({ width: film.current.videoWidth, height: film.current.videoHeight });
      },
      onLoadedData: () => {
        if (still.current) still.current.hidden = true;
        setThere(true);
      },
      onError: () => setDamaged(url),
    },
  };
}
