/** The place of one file: the file itself, and what says that it is still coming or damaged. */
import { sayBroken } from '#page/pieces/words.ts';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { useFailed, type Again } from '#page/pieces/again.ts';
import { Coming } from '#page/pieces/coming.tsx';
import type { Pane } from '#page/pieces/file-type.ts';
import type { IconName } from '#page/pieces/icons.ts';

export const Place = ({ children }: { children: ReactNode }) => (
  <div className="relative size-full overflow-hidden bg-sunk">{children}</div>
);

/** Only what stands for the file until its type is there. */
export const Waiting = (props: Pick<ComponentProps<typeof Coming>, 'file' | 'icon'>) => (
  <Place>
    <Coming {...props} loading />
  </Place>
);

interface Props {
  pane: Pane;
  file: File;
  /** That of its type. */
  icon: IconName;
  /** The class of what lies behind its small picture. */
  behind: string | undefined;
  tried: Again;
  learn: (measured: Pane['measured']) => void;
}

export function FilePane({ pane: { shows, state, measured }, file, icon, behind, tried, learn }: Props) {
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
      {shows}
      {tried.isDamaged ? (
        <div className="absolute inset-0">
          <Absent {...sayBroken(file)} name={file.name} />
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
    </Place>
  );
}
