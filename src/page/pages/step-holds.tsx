/** All the files of a step with those it uses, or why there are none. */
import type { ComponentProps } from 'react';
import { Says } from '#page/pieces/says.tsx';
import { Tiles } from '#page/pieces/shelf.tsx';
import { FileTile } from '#page/views/files.tsx';
import { Skeleton, SkeletonBox } from '#page/pieces/skeleton.tsx';
import { StepShelf } from '#page/views/step-shelf.tsx';
import { standIns } from '#page/views/steps.ts';
import { type Below, UsedGroups } from '#page/views/used-group.tsx';
import { NoFile } from './no-file.tsx';

/** The files that stand for some of a step. */
const FilesUsed = (props: Below) => (
  <UsedGroups {...props} coming={<TilesComing />} count={({ files }) => files.length}>
    {(_, { files }) =>
      files.length > 0 ? (
        <Tiles>
          {files.map((file) => (
            <FileTile key={file.path} file={file} />
          ))}
        </Tiles>
      ) : (
        <Says>No files yet.</Says>
      )
    }
  </UsedGroups>
);

const TilesComing = () => (
  <Skeleton>
    <Tiles>
      <SkeletonBox size="aspect-tile" />
      <SkeletonBox size="aspect-tile" />
    </Tiles>
  </Skeleton>
);

export function StepHolds({ place, step, ...known }: ComponentProps<typeof NoFile> & { place: string }) {
  const hasOwn = (step?.files.length ?? 0) > 0;
  return (
    <>
      {step && hasOwn && <StepShelf place={place} step={step} />}
      {!hasOwn && standIns(step).length === 0 && <NoFile {...known} step={step} />}
      <FilesUsed shown={known.shown} {...{ place, step }} isBelow={hasOwn} />
    </>
  );
}
