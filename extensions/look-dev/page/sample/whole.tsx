/** A whole view with some records in it, to look at. */
import { DrawnView, type Listed, useWidth } from '#page/for-pieces.ts';
import { view } from './setup.ts';

interface Props {
  list: Listed;
  /** What it shows, for a screen reader. */
  name: string;
  /** The record that is open beside it. */
  open?: string;
  /** How high it stands. Low is for a few rows. */
  size?: 'low' | 'usual' | 'high';
}

const NONE = {};

export function Whole({ list, name, open, size = 'usual' }: Props) {
  const [width, ref] = useWidth();
  const shown = view(list.found.asked.view ?? 'list');
  const beside = list.found.lines.flatMap((line) => ('row' in line && line.row.id === open ? line.row.id : []))[0];
  return (
    <div ref={ref} inert className={`whole ${size}`}>
      {width !== null && (
        <DrawnView
          view={shown}
          list={list}
          place={`look-dev/${name}`}
          keeps={`look-dev/${name}`}
          name={name}
          open={beside}
          options={NONE}
          width={width}
        />
      )}
    </div>
  );
}
