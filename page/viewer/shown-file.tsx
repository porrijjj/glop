/** The file itself, or why it can't be shown, and its buttons. */
import { Suspense, type ComponentProps, type ReactNode } from 'react';
import { Absent } from '#page/pieces/absent.tsx';
import { Buttons } from './buttons.tsx';
import { Place, Waiting } from './file-place.tsx';
import { Guarded } from '#page/pieces/guarded.ts';
import { OpenFile } from './open-file.tsx';

const NOT_THERE = { missing: 'Missing file', changed: 'Changed since' };

export function ShownFile(props: Omit<ComponentProps<typeof OpenFile>, 'type' | 'otherwise'>) {
  const { file, kept, talk, buttons } = props;
  const only = (shows: ReactNode) => (
    <>
      <Place>{shows}</Place>
      <Buttons file={file} kept={kept} talk={talk} {...buttons} />
    </>
  );
  const none = only(<Absent says={file.state ? NOT_THERE[file.state] : 'No preview'} name={file.name} />);
  if (file.state || file.type === null) return none;
  return (
    <Guarded instead={none}>
      <Suspense fallback={only(<Waiting file={file} />)}>
        <OpenFile {...props} type={file.type} otherwise={none} />
      </Suspense>
    </Guarded>
  );
}
