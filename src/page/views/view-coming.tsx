/** A tab whose records aren't there yet, in the shape of the view it is in. */
import type { ComponentProps, ReactNode } from 'react';
import type { View } from '#page/data/views.ts';
import { Room } from '#page/pieces/room.tsx';
import { SkeletonLine, SkeletonBox, Skeleton } from '#page/pieces/skeleton.tsx';
import { columnsIn, useWidth } from './lay-out.ts';
import { ListSide } from './list-side.tsx';

interface Props {
  view: View | undefined;
  /** How far it is, in the place of what a toolbar says about its tab. */
  says?: ReactNode;
}

export function ViewComing({ view, says = false }: Props) {
  const [width, ref] = useWidth();
  return (
    <div ref={ref} className="relative flex min-h-0 flex-1">
      <Skeleton>
        <div className="flex h-full flex-col">
          <div className="toolbar flex flex-none items-center gap-2">
            <SkeletonBox size="h-control-2 w-search max-w-2/5" />
            {says === false && (
              <span className="ml-auto">
                <SkeletonBox size="h-control-2 w-share" />
              </span>
            )}
          </div>
          {width !== null && <Shape view={view} width={width} />}
        </div>
      </Skeleton>
      {says !== false && (
        <p className="absolute top-3 right-side flex h-control-2 max-w-1/2 items-center text-2 whitespace-pre text-soft">
          {says}
        </p>
      )}
    </div>
  );
}

/** The same under a toolbar that is there already, while the code of a view is loaded. */
export const ShapeComing = (props: ComponentProps<typeof Shape>) => (
  <Skeleton>
    <Shape {...props} />
  </Skeleton>
);

const some = Array.from({ length: 10 }, (_, i) => i);

function Shape({ view, width }: { view: View | undefined; width: number }) {
  const { across, look } = columnsIn(width);
  if (view?.opens === 'beside')
    return (
      <div className="flex min-h-0 flex-1">
        <ListSide name="" isAlone={false}>
          {() => <Rows />}
        </ListSide>
      </div>
    );
  if (view?.id === 'table' || view?.lines === 'days') return <Rows />;
  return (
    <Room kind="cards">
      <div className={`grid items-start gap-y-4 pt-4 ${look}`}>
        {some.slice(0, 2 * across).map((one) => (
          <Card key={one} />
        ))}
      </div>
    </Room>
  );
}

const Rows = () => (
  <div className="grid gap-1 px-side pt-2 text-2">
    {some.slice(0, 6).map((one) => (
      <div key={one} className="flex min-h-row items-center gap-2 py-1">
        <SkeletonBox size="size-face" />
        <div className="flex-1">
          <SkeletonLine length="long" />
          <SkeletonLine length="short" />
        </div>
      </div>
    ))}
  </div>
);

const Card = () => (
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
