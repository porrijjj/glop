/** The shape of one record that isn't here yet, for a whole view that is coming and for a row somebody has scrolled to. */
import { Skeleton, SkeletonBox, SkeletonLine } from '#page/pieces/skeleton.tsx';

export const RowShape = () => (
  <div className="flex min-h-row items-center gap-2 py-1">
    <SkeletonBox size="size-face" />
    <div className="flex-1">
      <SkeletonLine length="long" />
      <SkeletonLine length="short" />
    </div>
  </div>
);

export const CardShape = () => (
  <div className="rounded-3 border border-line p-3 text-2">
    <span className="text-4 leading-1">
      <SkeletonLine length="long" />
    </span>
    <div className="mt-1">
      <SkeletonLine length="whole" />
      <SkeletonLine length="usual" />
    </div>
    <div className="-mx-3 mt-3 border-t border-line px-3 pt-3">
      <SkeletonLine />
      <SkeletonLine length="short" />
    </div>
  </div>
);

export const RowComing = () => (
  <Skeleton silent>
    <RowShape />
  </Skeleton>
);

/** A row of only one line, as in a table. */
export const LineComing = () => (
  <Skeleton silent>
    <div className="px-side py-2">
      <SkeletonLine />
    </div>
  </Skeleton>
);

export const CardComing = () => (
  <Skeleton silent>
    <CardShape />
  </Skeleton>
);
