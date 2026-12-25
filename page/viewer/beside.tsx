/** What the side bar of a file shows, one at a time. */
import type { ReactNode } from 'react';
import type { Aim } from './aim.ts';
import { Comments } from './comments.tsx';
import { FileInfo, type FileInfoProps } from './file-info.tsx';
import type { Talk } from './talk.ts';

export interface Beside extends FileInfoProps {
  side: string | undefined;
  talk: Talk | undefined;
  aim: Aim;
  /** The names of the movements of a model. */
  clips: readonly string[];
}

export function besideOf({ side, talk, aim, clips, ...info }: Beside): { name: string; shows: ReactNode } | undefined {
  if (side === 'info') return { name: 'File info', shows: <FileInfo {...info} /> };
  if (side !== 'comments' || !talk) return undefined;
  return { name: 'Comments', shows: <Comments type={info.file.type} talk={talk} aim={aim} clips={clips} /> };
}
