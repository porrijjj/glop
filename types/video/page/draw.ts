/** Draws the small picture of a video, without ever holding all of the file. */
import type { FileType } from '#page/pieces/file-type.ts';
import { copy, letGo } from './film.ts';

/** On the longer side. */
const MOST = 512;
const QUALITY = 0.88;
/** The first picture is often black, in seconds. */
const START = 0.1;

async function drawn(url: string, signal: AbortSignal): Promise<Blob> {
  const film = document.createElement('video');
  film.muted = true;
  film.preload = 'auto';
  try {
    await new Promise<void>((resolve, reject) => {
      film.addEventListener('loadeddata', () => resolve(), { once: true });
      film.addEventListener('error', () => reject(new Error("The small picture can't be drawn")), { once: true });
      signal.addEventListener('abort', () => reject(new Error('Nobody waits for it any more')), { once: true });
      film.src = `${url}#t=${START}`;
    });
    const paper = new OffscreenCanvas(1, 1);
    copy(film, paper, MOST);
    return await paper.convertToBlob({ type: 'image/webp', quality: QUALITY });
  } finally {
    letGo(film);
  }
}

export const draw: NonNullable<FileType['draw']> = ({ url }, { signal }) =>
  url === undefined ? Promise.resolve(url) : drawn(url, signal);
