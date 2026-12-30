/** A tab whose records aren't there yet, in the shape of the view it is in. */
import type { ComponentProps, ReactNode } from 'react';
import type { View } from '#page/data/views.ts';
import { SkeletonBox, Skeleton } from '#page/pieces/skeleton.tsx';
import { useWidth } from './lay-out.ts';
import { OWN_VIEWS, ownView } from './own-views.ts';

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

/** The same under a toolbar that is there already. */
export const ShapeComing = (props: ComponentProps<typeof Shape>) => (
  <Skeleton>
    <Shape {...props} />
  </Skeleton>
);

/** That of an extension has the shape of the one of ours that is most like it. */
const likeOf = (view: View | undefined) =>
  view?.opens === 'beside' ? OWN_VIEWS.list : view?.lines === 'days' ? OWN_VIEWS.timeline : OWN_VIEWS.grid;

function Shape({ view, width }: { view: View | undefined; width: number }) {
  const { Coming } = (view && ownView(view.id)) ?? likeOf(view);
  return <Coming width={width} />;
}
