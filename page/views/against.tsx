/** What was made after a reference, beside that reference, as any other two files are compared. */
import { useRef } from 'react';
import type { Result } from '#calls/shapes/activity.ts';
import { Choose } from '#page/pieces/menu.tsx';
import { useNear } from '#page/pieces/near.ts';
import { filesOf } from '#page/viewer/sides.ts';
import { Viewer } from '#page/viewer/viewer.tsx';
import type { Shown } from './facts.tsx';
import { useKept } from './file-kept.ts';
import { useForViewer } from './for-viewer.tsx';

interface Props extends Pick<NonNullable<Result['compared']>[number], 'reference' | 'files'> {
  shown: Shown;
  /** Where the page remembers what somebody did with it. */
  place: string;
}

export function Against({ shown, reference, files, place }: Props) {
  const kept = useKept(place);
  const box = useRef<HTMLDivElement>(null);
  const near = useNear(box);
  const around = useForViewer(shown);
  const file = files.find(({ path }) => path === kept.against) ?? files[0];
  if (!file) return null;
  // With one name for both, only their paths tell them apart
  const by = file.name === reference.name ? 'path' : 'name';
  const others = files.map((one) => ({ id: one.path, name: one[by], file: one }));
  const choice =
    files.length > 1 ? (
      <Choose
        name="Files"
        options={files.map(({ path: id, name }) => ({ id, name }))}
        picked={file.path}
        onPick={kept.compareWith}
      />
    ) : undefined;
  return (
    <div ref={box} className="overflow-hidden rounded-3 border border-line">
      <Viewer
        framed
        files={filesOf(reference, { own: reference[by], others }, file.path)}
        gone="Missing reference"
        tools={choice}
        {...{ near, kept }}
        {...around}
      />
    </div>
  );
}
