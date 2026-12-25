/** One file, or why it can't be shown, and its buttons. */
import { Suspense, type ComponentProps, type ReactNode } from 'react';
import { Absent } from '#page/pieces/absent.tsx';
import { Coming } from '#page/pieces/coming.tsx';
import { Guarded } from '#page/pieces/guarded.ts';
import { sayAbsent } from '#page/pieces/words.ts';
import { Buttons } from './buttons.tsx';
import type { Drawn } from './drawn.tsx';
import { Place } from './file-place.tsx';
import { OpenFile } from './open-file.tsx';
import type { Files } from './sides.ts';

export interface OneFileProps extends Omit<ComponentProps<typeof Drawn>, 'look' | 'type' | 'files'> {
  file: Files[0];
}

export function OneFile({ file, ...props }: OneFileProps) {
  const { kept, talk, buttons } = props;
  const only = (shows: ReactNode) => (
    <>
      <Place>{shows}</Place>
      <Buttons file={file} kept={kept} talk={talk} {...buttons} />
    </>
  );
  const none = only(<Absent says={sayAbsent(file.state)} name={file.name} />);
  if (file.state || file.type === null) return none;
  return (
    <Guarded instead={none}>
      <Suspense fallback={only(<Coming file={file} icon="file" loading />)}>
        <OpenFile {...props} files={[file]} type={file.type} otherwise={none} />
      </Suspense>
    </Guarded>
  );
}
