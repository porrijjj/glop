/** In the place of records that something names and the project doesn't have. */
import { LostCard } from '#page/pieces/card.tsx';
import { columnsIn, useWidth } from './lay-out.ts';

export function Lost({ names }: { names: readonly string[] }) {
  const [width, ref] = useWidth();
  return (
    <div ref={ref} className={`grid items-start gap-y-4 ${columnsIn(width ?? 0).look}`}>
      {names.map((name) => (
        <LostCard key={name} name={name} says="Missing record" />
      ))}
    </div>
  );
}
