/** What is open: one file, or two that are compared. */
import { Suspense } from 'react';
import { Guarded } from '#page/pieces/guarded.ts';
import { Place, Waiting } from './file-place.tsx';
import { OneFile, type OneFileProps } from './one-file.tsx';
import { OpenFile } from './open-file.tsx';
import type { Files } from './sides.ts';
import { Twin } from './twin.tsx';

interface Props extends Omit<OneFileProps, 'file' | 'sight'> {
  files: Files;
}

export function ShownFile({ files: [file, other], ...props }: Props) {
  return other ? (
    <Two {...props} first={file} second={other} />
  ) : (
    <OneFile {...props} file={file} sight={props.kept.sights.alone} />
  );
}

interface TwoProps extends Omit<Props, 'files'> {
  first: Files[0];
  second: Files[0];
}

/** Two of one type can be seen as one, when that type can do it. */
function Two({ first, second, ...props }: TwoProps) {
  const { kept } = props;
  const apart = <Apart {...props} first={first} second={second} />;
  if (first.state || second.state || first.type === null || first.type !== second.type) return apart;
  return (
    <Guarded instead={apart}>
      <Suspense fallback={<Twin sides={[coming(first), coming(second)]} kept={kept} />}>
        <OpenFile {...props} files={[first, second]} sight={kept.sights.both} type={first.type} otherwise={apart} />
      </Suspense>
    </Guarded>
  );
}

const coming = (file: Files[0]) => ({
  name: file.name,
  shows: (
    <Place>
      <Waiting file={file} />
    </Place>
  ),
});

/** Any other two only stand side by side, each as if it was alone and without the buttons. */
function Apart({ first, second, learn, ...props }: TwoProps) {
  const { kept, buttons } = props;
  const none = { ...buttons, at: null };
  return (
    <Twin
      kept={kept}
      sides={[
        {
          name: first.name,
          shows: <OneFile {...props} file={first} sight={kept.sights.first} learn={learn} buttons={none} />,
        },
        {
          name: second.name,
          shows: (
            <OneFile {...props} file={second} sight={kept.sights.second} learn={[learn[1], learn[0]]} buttons={none} />
          ),
        },
      ]}
    />
  );
}
