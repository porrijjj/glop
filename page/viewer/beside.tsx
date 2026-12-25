/** What the side bar of a file shows, one at a time. */
import type { ReactNode } from 'react';
import type { Pane } from '#page/pieces/file-type.ts';
import type { Aim } from './aim.ts';
import { Comments } from './comments.tsx';
import { FileInfo, type FileInfoProps } from './file-info.tsx';
import type { Files } from './sides.ts';
import type { Talk } from './talk.ts';

export interface Open {
  name: string;
  /** When its name doesn't say it all. */
  label?: string;
  shows: ReactNode;
}

export interface Beside extends Pick<FileInfoProps, 'draw' | 'linkTo'> {
  side: string | undefined;
  files: Files;
  /** What only the page found out about each. */
  measured: readonly Pane['measured'][];
  talk: Talk | undefined;
  aim: Aim;
  /** The names of the movements of a model. */
  clips: readonly string[];
}

export function besideOf({ side, files, measured, talk, aim, clips, ...info }: Beside): Open | undefined {
  if (side === 'comments' && talk)
    return { name: 'Comments', shows: <Comments type={files[0].type} talk={talk} aim={aim} clips={clips} /> };
  const at = ['info', 'info:2'].indexOf(side ?? '');
  const file = files[at];
  if (!file) return undefined;
  const isOneOfTwo = files.length === 2;
  return {
    name: 'File info',
    ...(isOneOfTwo && { label: `File info for ${file.name}` }),
    shows: <FileInfo {...info} file={file} measured={measured[at]} named={isOneOfTwo} />,
  };
}
