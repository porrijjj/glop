/** What the page knows of each view, whoever brings it. */
import { useProject, type Setup } from './project.ts';

export type View = Setup['views'][number];

const viewIn = ({ views }: Pick<Setup, 'views'>, id: string | undefined): View | undefined =>
  views.find((one) => one.id === id);

/** Whether this view shows what happened, and not records. Only a tab about that has one with days. */
export const isActivity = (setup: Pick<Setup, 'views'>, view: string | undefined): boolean =>
  viewIn(setup, view)?.lines === 'days';

/** The views of a tab. */
export function useViews(ids: readonly string[]): View[] {
  const { views } = useProject().setup;
  return ids.flatMap((id) => viewIn({ views }, id) ?? []);
}
