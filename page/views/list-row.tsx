/** What stands in the list: records, and the values they are grouped by. */
import type { RecordId } from '#calls/shapes/ids.ts';
import type { Row } from '#calls/shapes/records.ts';
import { toAddress, usePlace } from '#page/data/address.ts';
import type { Found, Group } from '#page/data/lines.ts';
import { HeadingRow, ListRow } from '#page/pieces/row.tsx';
import { Value } from '#page/pieces/value.tsx';
import { pictureOf, statusOf, valueOf, type Shown } from './facts.tsx';
import type { OnFold } from './folds.ts';
import { valueOfGroup } from './group.tsx';
import { marksOf } from './named.ts';

/** The kinds of values that are short enough to stand beside a name. */
const BRIEF = new Set(['share', 'number', 'date', 'date-time']);

interface Props {
  shown: Shown;
  found: Found;
  /** The one beside the list. */
  open: RecordId | undefined;
}

interface RecordProps extends Props {
  row: Row;
  depth: number;
  count?: number;
  fold?: { open: boolean; onFold: ReturnType<OnFold> } | null;
}

/** A click on it opens the record beside the list. */
export function RecordRow({ shown, found: { picture, uses }, open, row, ...line }: RecordProps) {
  const place = usePlace();
  const { byId, names } = shown;
  const by = byId.properties.get(uses.sort);
  const value = by && BRIEF.has(by.kind) ? valueOf(shown, row, by) : null;
  return (
    <ListRow
      {...line}
      name={row.name}
      href={toAddress({ ...place, on: row.id, step: undefined, sub: undefined })}
      open={row.id === open}
      picture={{ widest: picture, ...pictureOf(shown, row) }}
      marks={marksOf(byId, names, row)}
      {...statusOf(shown, row.status)}
      {...(value && { value: <Value value={value} /> })}
    />
  );
}

/** A value that is a record is the row of that one, and any other only opens and closes. */
export function RowsHeading({ group, onFold, ...props }: Props & { group: Group; onFold: OnFold }) {
  const { row, count, depth, key, open } = group;
  const fold = { open, onFold: onFold(key) };
  if (row) return <RecordRow {...props} row={row} depth={depth} count={count} fold={count > 0 ? fold : null} />;
  const { name, look } = valueOfGroup(props.shown, group);
  return (
    <HeadingRow name={name} depth={depth} count={count} {...fold}>
      {look ?? name}
    </HeadingRow>
  );
}
