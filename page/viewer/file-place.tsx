/** The place of one file: the file itself, and what says that it is still coming or damaged. */
import { useEffect, type ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import type { Pane } from '#page/pieces/file-type.ts';
import { Loading } from '#page/pieces/loading.tsx';

export const Place = ({ children }: { children: ReactNode }) => (
  <div className="relative size-full overflow-hidden bg-sunk">{children}</div>
);

interface Props {
  pane: Pane;
  file: File;
  learn: (measured: Pane['measured']) => void;
}

export function FilePane({ pane: { shows, state, measured }, file, learn }: Props) {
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
        <Waiting file={file} loading={isComing} share={isComing ? state.loaded : undefined} />
      )}
    </Place>
  );
}

/** Its small picture stands in for it, no larger than the file will be. */
export function Waiting({
  file,
  loading = true,
  share,
}: {
  file: File;
  loading?: boolean;
  share?: number | undefined;
}) {
  const { preview, width, height } = file;
  return (
    <Loading loading={loading} icon="file" {...(share !== undefined && { share })}>
      {preview === null ? undefined : (
        <img src={preview} alt="" width={width} height={height} className="max-h-full max-w-full object-contain" />
      )}
    </Loading>
  );
}
