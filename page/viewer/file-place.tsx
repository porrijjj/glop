/** The place of one file: the file itself, and what says that it is still coming or damaged. */
import { useEffect, type ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { Coming } from '#page/pieces/coming.tsx';
import type { Pane } from '#page/pieces/file-type.ts';

export const Place = ({ children }: { children: ReactNode }) => (
  <div className="relative size-full overflow-hidden bg-sunk">{children}</div>
);

interface Props {
  pane: Pane;
  file: File;
  /** The class of what lies behind its small picture. */
  behind: string | undefined;
  learn: (measured: Pane['measured']) => void;
}

export function FilePane({ pane: { shows, state, measured }, file, behind, learn }: Props) {
  const { width, height, seconds } = measured ?? {};
  useEffect(
    () =>
      learn({
        ...(width !== undefined && { width }),
        ...(height !== undefined && { height }),
        ...(seconds !== undefined && { seconds }),
      }),
    [learn, width, height, seconds],
  );
  const isComing = typeof state === 'object';
  return (
    <Place>
      {shows}
      {state === 'damaged' ? (
        <div className="absolute inset-0">
          <Absent says="Unreadable file" name={file.name} bad />
        </div>
      ) : (
        <Coming
          file={file}
          icon="file"
          behind={behind}
          loading={isComing}
          share={isComing ? state.loaded : undefined}
        />
      )}
    </Place>
  );
}
