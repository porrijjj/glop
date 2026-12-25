/** The place of one file: the file itself, and what says that it is still coming or damaged. */
import { sayBroken } from '#page/pieces/words.ts';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { Coming } from '#page/pieces/coming.tsx';
import { didNotLoad } from '#page/pieces/elsewhere.ts';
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
  learn: (measured: Pane['measured']) => void;
}

export function FilePane({ pane: { shows, state, measured }, file, icon, behind, learn }: Props) {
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
  const { link, url } = file;
  const isDamaged = state === 'damaged';
  useEffect(() => {
    if (isDamaged) didNotLoad({ ...(link !== undefined && { link }), ...(url !== undefined && { url }) });
  }, [isDamaged, link, url]);
  const isComing = typeof state === 'object';
  return (
    <Place>
      {shows}
      {isDamaged ? (
        <div className="absolute inset-0">
          <Absent {...sayBroken(file)} name={file.name} />
        </div>
      ) : (
        <Coming
          file={file}
          icon={icon}
          behind={behind}
          loading={isComing}
          share={isComing ? state.loaded : undefined}
        />
      )}
    </Place>
  );
}
