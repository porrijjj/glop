/** A video on a card and in a text. */
import { useEffect, useEffectEvent, useRef, type ComponentProps } from 'react';
import { Absent } from '#page/pieces/absent.tsx';
import { Coming } from '#page/pieces/coming.tsx';
import type { FileType } from '#page/pieces/file-type.ts';
import { useNear } from '#page/pieces/near.ts';
import { forgetPlaying, playAlone } from '#page/pieces/one-plays.ts';
import { letGo, useFilm } from './film.ts';

/** Without its sound, since nobody asked for that by pointing at it. */
export function Moving({ file: { url, name }, there }: ComponentProps<NonNullable<FileType['Alive']>>) {
  const film = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const { current: player } = film;
    if (!player || url === undefined) return () => {};
    player.src = url;
    player.play().catch(() => null); // its small picture stays when it can't
    return () => letGo(player);
  }, [url]);
  return (
    <video ref={film} aria-label={name} muted loop playsInline onPlaying={there} className="size-full object-contain" />
  );
}

/** The start of one on another website, whose first picture is often black. */
export function Linked({ file: { url }, there, broken }: ComponentProps<NonNullable<FileType['Linked']>>) {
  const film = useRef<HTMLVideoElement>(null);
  const fail = useEffectEvent(broken);
  useEffect(() => {
    const { current: player } = film;
    if (!player || url === undefined) return () => {};
    const left = new AbortController();
    player.addEventListener('error', () => fail(), left);
    player.src = `${url}#t=0.1`;
    return () => {
      left.abort();
      letGo(player);
    };
  }, [url]);
  return <video ref={film} aria-hidden muted playsInline preload="metadata" onLoadedData={there} />;
}

/** With the browser's own buttons, since a text has no room for ours. */
export function Inline({ file }: ComponentProps<FileType['Inline']>) {
  const { url, name, width, height } = file;
  const box = useRef<HTMLDivElement>(null);
  const near = useNear(box);
  const { film, still, state, hears } = useFilm(url, near, (does) => does());
  useEffect(() => {
    const { current: player } = film;
    if (!player) return () => {};
    const stop = () => player.pause();
    const start = () => playAlone(stop);
    player.addEventListener('play', start);
    return () => {
      player.removeEventListener('play', start);
      forgetPlaying(stop);
    };
  }, [film]);
  return (
    <div ref={box} className="relative w-fit overflow-hidden rounded-2 bg-sunk">
      {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- nobody has written any for it */}
      <video
        ref={film}
        aria-label={name}
        controls
        playsInline
        preload="metadata"
        width={width}
        height={height}
        className="h-auto max-w-full"
        {...hears}
      />
      <canvas ref={still} hidden className="pointer-events-none absolute inset-0 size-full" />
      {state === 'damaged' ? (
        <div className="absolute inset-0 bg-inherit">
          <Absent says="Unreadable file" name={name} bad />
        </div>
      ) : (
        <Coming file={file} icon="play" loading={state !== 'there'} />
      )}
    </div>
  );
}
