import { Entry } from './entry.tsx';
import { SkeletonBox, SkeletonLine } from './skeleton.tsx';

/** A row of `Entries` that is still coming. */
export const EntryComing = () => (
  <Entry name={<SkeletonLine />} says={<SkeletonLine length="long" />} quiet={<SkeletonLine length="short" />}>
    <SkeletonBox size="h-control-2 w-share" />
  </Entry>
);
