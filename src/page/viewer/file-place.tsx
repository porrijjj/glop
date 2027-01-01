/** An open file in its place, and what says that it is still coming or damaged. */
import { sayBroken } from '#page/pieces/words.ts';
import { useEffect, type ComponentProps } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { useFailed, type Again } from '#page/pieces/again.ts';
import { Coming } from '#page/pieces/loading.tsx';
import { DrawnBy } from '#page/viewer/drawn-by.tsx';
import type { Pane } from '#page/pieces/file-type.ts';
import { Place } from './instead-of.tsx';
import type { Look } from './types.ts';

interface Props {
  pane: Pane;
  file: File;
  /** That of its type. */
  icon: ComponentProps<typeof Coming>['icon'];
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
