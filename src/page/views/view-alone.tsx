/** A tab with a view that shows no records. */
import type { Setup } from '#page/data/project.ts';
import type { View } from '#page/data/views.ts';
import { DrawnAlone } from './drawn-view.tsx';
import { useWidth } from './lay-out.ts';

const NO_OPTIONS = {};

interface Props {
  view: View;
  tab: Pick<Setup['pages'][number]['tabs'][number], 'name' | 'options'>;
}

/** Nothing else is in it. */
export function ViewAlone({ view, tab: { name, options = NO_OPTIONS } }: Props) {
  const [width, ref] = useWidth();
  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col">
      {width !== null && <DrawnAlone {...{ view, name, width, options }} />}
    </div>
  );
}
