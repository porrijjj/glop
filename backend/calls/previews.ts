/** The small pictures of files, which the page draws and glop keeps. */
import { isListed } from '#backend/cache/measured.ts';
import type { Here } from './here.ts';

const isWebp = (content: Buffer): boolean =>
  content.toString('latin1', 0, 4) === 'RIFF' &&
  content.toString('latin1', 8, 12) === 'WEBP' &&
  content.readUInt32LE(4) === content.length - 8;

/** Where one is on this computer. */
export const previewAt = (here: Here, project: string, mark: string): Promise<string> =>
  here.ask(project, ({ previews }) => previews.placeOf(mark));

/** Keeps one. Not for a file that no record lists, or when it isn't a WebP picture. Gives whether it did. */
export const keepPreview = (here: Here, project: string, mark: string, content: Buffer): Promise<boolean> =>
  here.ask(project, ({ db, previews }) => {
    if (!isWebp(content) || !isListed(db, mark)) return false;
    if (!previews.has(mark)) previews.keep(mark, content);
    return true;
  });
