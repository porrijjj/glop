/** What is open: one file, or two that are compared. */
import { Suspense } from 'react';
import { useElsewhere } from '#page/pieces/elsewhere.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { LoadingPlace } from '#page/pieces/loading.tsx';
import { Corner } from './corner.tsx';
import { Waiting } from './file-place.tsx';
import { OneFile, type OneFileProps } from './one-file.tsx';
import { OpenFile } from './open-file.tsx';
import type { Files } from './sides.ts';
import { Twin } from './twin.tsx';

interface Props extends Omit<OneFileProps, 'file' | 'sight'> {
  files: Files;
  /** Nothing above it says its name, so that lies over its corner. */
  corner: boolean;
}

export const ShownFile = (props: Props) => (
  <LoadingPlace>
    <Shown {...props} />
  </LoadingPlace>
);

function Shown({ files: [file, other], corner, ...props }: Props) {
  const { kept, buttons } = props;
  if (other) return <Two {...props} first={file} second={other} />; // which each have theirs there
  const hasName = corner && !buttons.hasScreen;
  return (
    <div className={`relative grid min-h-0 ${hasName ? 'has-corner' : ''}`}>
      <OneFile {...props} file={file} sight={kept.sights.alone} />
      {hasName && (
        <div className="file-corner">
          <Corner name={file.name} opens="info" kept={kept} alone />
        </div>
      )}
    </div>
  );
}

interface TwoProps extends Omit<Props, 'files' | 'corner'> {
  first: Files[0];
  second: Files[0];
}

/** Two of one type can be seen as one, when that type can do it. */
function Two({ first, second, gone, ...props }: TwoProps) {
  const { iconOf, kept } = props;
  const isElsewhere = useElsewhere();
  const coming = (file: Files[0]) => ({ name: file.name, shows: <Waiting file={file} icon={iconOf(file)} /> });
  const apart = <Apart {...props} first={first} second={second} gone={gone} />;
  if (isElsewhere(first) || isElsewhere(second)) return apart;
  if (first.state || second.state || first.type === null || first.type !== second.type) return apart;
  return (
    <Guarded instead={apart}>
      <Suspense fallback={<Twin sides={[coming(first), coming(second)]} kept={kept} />}>
        <OpenFile
          {...props}
          files={[first, second]}
          sight={kept.sights.both}
          type={first.type}
          otherwise={() => apart}
        />
      </Suspense>
    </Guarded>
  );
}

const nothing = () => {};

/** Any other two only stand side by side, each as if it was alone and without the buttons. */
function Apart({ first, second, hears, gone, ...props }: TwoProps) {
  const { kept, buttons } = props;
  const none = { ...buttons, at: null };
  const [one, other] = hears.measured;
  const alone = { ...hears, clips: nothing, options: nothing };
  return (
    <Twin
      kept={kept}
      sides={[
        {
          name: first.name,
          shows: <OneFile {...props} file={first} gone={gone} sight={kept.sights.first} hears={alone} buttons={none} />,
        },
        {
          name: second.name,
          shows: (
            <OneFile
              {...props}
              file={second}
              sight={kept.sights.second}
              hears={{ ...alone, measured: [other, one] }}
              buttons={none}
            />
          ),
        },
      ]}
    />
  );
}
