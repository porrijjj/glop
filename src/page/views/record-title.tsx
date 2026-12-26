/** The title of an open record, the same for every type: its sign, its name, and what follows that. */
import type { Row } from '#calls/shapes/records.ts';
import type { Names } from '#page/data/lines.ts';
import { Marks, TypeIcon } from '#page/pieces/record-name.tsx';
import { marksOf, signOf, useSetupById } from './named.ts';

export function RecordTitle({ row, names }: { row: Row; names: Names }) {
  const byId = useSetupById();
  return (
    <span className="title-lines flex items-baseline gap-2 text-4 leading-1 font-2 tracking-snug wrap-anywhere">
      <TypeIcon {...signOf(byId, row)} title />
      <span>
        {row.name}
        <Marks {...marksOf(byId, names, row)} />
      </span>
    </span>
  );
}
