/** What the page knows of each view, whoever brings it. */
import { useProject, type Setup } from './project.ts';

export type View = Setup['views'][number];

export const viewIn = ({ views }: Pick<Setup, 'views'>, id: string | undefined): View | undefined =>
  views.find((one) => one.id === id);

/** Whether a tab is about what happened, and not about records. */
export const isActivity = (setup: Pick<Setup, 'views'>, { first }: { first: string }): boolean =>
  viewIn(setup, first)?.lines === 'days';

/** The views of a tab. */
export function useViews(ids: readonly string[]): View[] {
  const { views } = useProject().setup;
  return ids.flatMap((id) => viewIn({ views }, id) ?? []);
}
