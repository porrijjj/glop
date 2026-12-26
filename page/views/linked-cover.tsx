/** The small picture of a file on another website, from there. */
import { useState } from 'react';
import type { Cover as File } from '#calls/shapes/files.ts';
import type { FileType } from '#page/pieces/file-type.ts';
import { Loading } from '#page/pieces/loading.tsx';
import { smallPlaces } from '#page/pieces/thumb.tsx';
import type { Kind } from './absent-of.ts';

interface LinkedProps extends Kind {
  file: File;
  near: boolean;
  alive: boolean;
  broken: () => void;
  Linked: NonNullable<FileType['Linked']>;
}

/** It is only there while it is near the screen. */
export function LinkedCover({ file, near, alive, broken, Linked, place, icon }: LinkedProps) {
  const [there, setThere] = useState<string>();
  const { icon: size, inside } = smallPlaces[place];
  return (
    <>
      {near && (
        <span className={`absolute inset-0 *:size-full ${inside} ${alive ? 'invisible' : ''}`}>
          <Linked file={file} there={() => setThere(file.url)} broken={broken} />
        </span>
      )}
      <Loading loading={!near || there !== file.url} icon={icon} size={size} small clear />
    </>
  );
}
