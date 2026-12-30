/** The shape of each view whose records aren't there yet. */
import { Room } from '#page/pieces/room.tsx';
import { columnsIn } from './lay-out.ts';
import { CardShape, LineShape, RowShape } from './line-coming.tsx';
import { ListSide } from './list-side.tsx';

const some = Array.from({ length: 10 }, (_, i) => i);

export const RowsComing = () => (
  <div className="grid gap-1 px-side pt-2 text-2">
    {some.slice(0, 6).map((one) => (
      <RowShape key={one} />
    ))}
  </div>
);

/** With room for the record beside it. */
export const ListComing = () => (
  <div className="flex min-h-0 flex-1">
    <ListSide name="" isAlone={false}>
      {() => <RowsComing />}
    </ListSide>
  </div>
);

export const TableComing = () => (
  <div className="grid">
    {some.map((one) => (
      <LineShape key={one} />
    ))}
  </div>
);

export function CardsComing({ width }: { width: number }) {
  const { across, look } = columnsIn(width);
  return (
    <Room kind="cards">
      <div className={`grid items-start gap-y-4 pt-4 ${look}`}>
        {some.slice(0, 2 * across).map((one) => (
          <CardShape key={one} />
        ))}
      </div>
    </Room>
  );
}
