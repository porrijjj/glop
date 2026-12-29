/** The place of one file: the file itself, and what says that it is still coming or damaged. */
import { sayBroken } from '#page/pieces/words.ts';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { useFailed, type Again } from '#page/pieces/again.ts';
import { Coming } from '#page/pieces/coming.tsx';
import { DrawnBy } from '#page/viewer/drawn-by.tsx';
import type { Pane } from '#page/pieces/file-type.ts';
import type { IconName } from '#page/pieces/icons.ts';
import type { Look } from './types.ts';

const Place = ({ children }: { children: ReactNode }) => (
  <div className="relative size-full overflow-hidden bg-sunk">{children}</div>
);

/** What stands in for a file whose size is known takes the same room. Any other has some room of its own. */
export const InsteadOf = ({ file: { width, height }, children }: { file: Partial<File>; children: ReactNode }) => (
  <Place>
    {width === undefined || height === undefined ? (
      <div className="file-instead">{children}</div>
    ) : (
      <div className="lens" style={{ ['--wide' as string]: width, ['--high' as string]: height }}>
        <div className="absolute inset-0">{children}</div>
      </div>
    )}
  </Place>
);

const UNKNOWN = { preview: null };

/** Only what stands for the file until its type is there, or all that is known of it. */
export const Waiting = ({ file, icon }: { file?: File | undefined } & Pick<ComponentProps<typeof Coming>, 'icon'>) => (
  <InsteadOf file={file ?? {}}>
    <Coming file={file ?? UNKNOWN} icon={icon} loading />
  </InsteadOf>
);

interface Props {
  pane: Pane;
  file: File;
  /** That of its type. */
  icon: IconName;
  look: Pick<Look, 'behind' | 'by'>;
  tried: Again;
  learn: (measured: Pane['measured']) => void;
}

export function FilePane({ pane: { shows, state, measured }, file, icon, look: { behind, by }, tried, learn }: Props) {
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
  useFailed(state === 'damaged', tried.fail);
  return (
    <Place>
      <DrawnBy extension={by}>
        {shows}
        {tried.isDamaged ? (
          <div className="absolute inset-0">
            <Absent {...sayBroken(file)} />
          </div>
        ) : (
          <Coming
            file={file}
            icon={icon}
            behind={behind}
            loading={state !== 'there'}
            share={typeof state === 'object' ? state.loaded : undefined}
          />
        )}
      </DrawnBy>
    </Place>
  );
}
