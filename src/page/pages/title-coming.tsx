/** In place of the title of a record that Glopper hasn't answered yet. A list that has the record already knows its name. */
import type { RecordId } from '#calls/shapes/ids.ts';
import { useRowSoFar } from '#page/data/row-so-far.ts';
import { Skeleton, SkeletonLine } from '#page/pieces/skeleton.tsx';
import { RecordTitle } from '#page/views/record-title.tsx';

export function TitleComing({ record }: { record: RecordId }) {
  const known = useRowSoFar(record);
  return known ? <RecordTitle row={known.row} /> : <NameComing />;
}

const NameComing = () => (
  <span className="title-lines flex w-list max-w-full text-4 leading-1">
    <Skeleton silent>
      <SkeletonLine length="long" />
    </Skeleton>
  </span>
);
