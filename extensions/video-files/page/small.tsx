/** A video on a card and in a text. */
import { useEffect, useEffectEvent, useRef, type ComponentProps } from 'react';
import { Loading, playsAlone, useFailed, useNear, type FileType } from '#page/for-extensions.ts';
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
  return <video ref={film} aria-label={name} muted loop playsInline onPlaying={there} className="video-whole" />;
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
export function Inline({ file, broken }: ComponentProps<FileType['Inline']>) {
  const { url, name, width, height, preview } = file;
  const box = useRef<HTMLDivElement>(null);
  const near = useNear(box);
  const { film, still, state, hears } = useFilm(url, near, (does) => does());
  useFailed(state === 'damaged', broken);
  useEffect(() => (film.current ? playsAlone(film.current) : undefined), [film]);
  return (
    <div ref={box} className="video-part">
      {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- nobody has written any for it */}
      <video
        ref={film}
        aria-label={name}
        controls
        playsInline
        preload="metadata"
        width={width}
        height={height}
        {...hears}
      />
      <canvas ref={still} hidden className="video-still" />
      <Loading loading={state !== 'there'} icon="play">
        {preview === null ? undefined : (
          <img src={preview} alt="" width={width} height={height} className="video-before" />
        )}
      </Loading>
    </div>
  );
}
