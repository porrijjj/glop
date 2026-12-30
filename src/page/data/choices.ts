/** What a list can be filtered, grouped and sorted by, and the way to change that. */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useConnection } from './connection.ts';
import type { Picks } from './lines.ts';
import { useProject } from './project.ts';

/**
 * What is offered in a tab with these filters. The choices of each filter come a moment later, since only this answer says
 * which filters there are. The words somebody looks for change nothing about it.
 */
export function useOffers(tab: string, { filters, not }: { [Way in keyof Picks]: Picks[Way] | undefined }) {
  const { ask } = useConnection();
  const { id: project } = useProject();
  const asked = { project, tab, take: 'all' as const, ...(filters && { filters }), ...(not && { not }) };
  const kept = { placeholderData: keepPreviousData };
  const { data: some } = useQuery(ask.choices.queryOptions(asked, kept));
  const properties = some?.filters ?? [];
  const { data: all } = useQuery(
    ask.choices.queryOptions({ ...asked, properties }, { ...kept, enabled: some !== undefined }),
  );
  return some && { ...some, choices: all?.choices ?? {}, names: { ...some.names, ...all?.names } };
}

export type Offers = NonNullable<ReturnType<typeof useOffers>>;
