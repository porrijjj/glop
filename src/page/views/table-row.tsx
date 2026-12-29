/** What stands in the table: records, and the values they are grouped by. */
import type { Row } from '#calls/shapes/records.ts';
import { recordOf, type Found, type Group, type Line } from '#page/data/lines.ts';
import { TableHeading, TableRow } from '#page/pieces/table.tsx';
import { cellOf, type Fact } from './columns.tsx';
import { usePicture, type Shown } from './facts.tsx';
import type { OnFold } from './folds.ts';
import { valueOfGroup } from './group.tsx';
import { LineComing } from './line-coming.tsx';
import { marksOf } from './named.ts';
import { standingOf } from './standing.ts';

interface Props {
  shown: Shown;
  found: Found;
  facts: readonly Fact[];
  /** Which row of the table it is. */
  at: number;
}

interface OfGroup extends Props {
  group: Group;
  onFold: OnFold;
}

/** One that isn't here yet has the shape of a row. */
export function RecordLine({ group, line, onFold, ...props }: OfGroup & { line: Line | undefined }) {
  const row = recordOf(line);
  if (!line || !row) return <LineComing />;
  return <Record {...props} row={row} {...standingOf(props.found, group, line, onFold)} />;
}

interface RecordProps extends Props, ReturnType<typeof standingOf> {
  row: Row;
  count?: number;
}

/** A click on it opens the record over the page. */
function Record({ shown, found, facts, row, ...standing }: RecordProps) {
  const { byId, names, hrefOf } = shown;
  const own = usePicture(shown, row);
  return (
    <TableRow
      {...standing}
      name={row.name}
      href={hrefOf(row.id)}
      picture={{ widest: found.picture, ...own }}
      marks={marksOf(byId, names, row)}
      cells={facts.map((fact) =>
        fact.kind === 'words'
          ? { id: fact.id, reads: true, value: row.about }
          : { id: fact.id, value: cellOf(shown, row, fact) },
      )}
    />
  );
}

/** A value that is a record is the row of that one, and any other only opens and closes. */
export function LinesHeading({ group, onFold, ...props }: OfGroup) {
  const { row, count, depth, key, open } = group;
  const fold = { open, onFold: onFold(key) };
  if (row) return <Record {...props} row={row} depth={depth} count={count} fold={count > 0 ? fold : null} />;
  const { name, look } = valueOfGroup(props.shown, group);
  return (
    <TableHeading name={name} at={props.at} depth={depth} count={count} {...fold}>
      {look}
    </TableHeading>
  );
}
