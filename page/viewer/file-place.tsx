/** The place of one file: the file itself, and what says that it is still coming or damaged. */
import { sayBroken } from '#page/pieces/words.ts';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { useFailed, type Again } from '#page/pieces/again.ts';
import { Coming } from '#page/pieces/coming.tsx';
import type { Pane } from '#page/pieces/file-type.ts';
import type { IconName } from '#page/pieces/icons.ts';

const Place = ({ children }: { children: ReactNode }) => (
  <div className="relative size-full overflow-hidden bg-sunk">{children}</div>
);

/** What stands in for a file whose size is known takes the same room. Any other has some room of its own. */
export const InsteadOf = ({ file: { width, height }, children }: { file: File; children: ReactNode }) => (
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

/** Only what stands for the file until its type is there. */
export const Waiting = (props: { file: File } & Pick<ComponentProps<typeof Coming>, 'icon'>) => (
  <InsteadOf file={props.file}>
    <Coming {...props} loading />
  </InsteadOf>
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
    </Place>
  );
}
