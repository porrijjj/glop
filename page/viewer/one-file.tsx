/** One file, or why it can't be shown, and its buttons. */
import { Suspense, type ComponentProps, type ReactNode } from 'react';
import { Coming } from '#page/pieces/coming.tsx';
import { useElsewhere } from '#page/pieces/elsewhere.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { Buttons } from './buttons.tsx';
import type { Drawn } from './drawn.tsx';
import { Place } from './file-place.tsx';
import { Instead } from './instead.tsx';
import { OpenFile } from './open-file.tsx';
import type { Files } from './sides.ts';

export interface OneFileProps extends Omit<ComponentProps<typeof Drawn>, 'look' | 'type' | 'files' | 'tries'> {
  file: Files[0];
}

export function OneFile({ file, ...props }: OneFileProps) {
  const { iconOf, kept, talk, buttons } = props;
  const isElsewhere = useElsewhere();
  const only = (shows: ReactNode) => (
    <>
      <Place>{shows}</Place>
      <Buttons file={file} kept={kept} talk={talk} {...buttons} />
    </>
  );
  const otherwise = (refused?: string) => only(<Instead file={file} refused={refused} />);
  const none = otherwise();
  if (isElsewhere(file) || file.state || file.type === null) return none;
  return (
    <Guarded instead={none}>
      <Suspense fallback={only(<Coming file={file} icon={iconOf(file)} loading />)}>
        <OpenFile {...props} files={[file]} type={file.type} otherwise={otherwise} />
      </Suspense>
    </Guarded>
  );
}
