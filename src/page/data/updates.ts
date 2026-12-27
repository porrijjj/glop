/**
 * Updates Glopper and extensions. How that goes shows in every place that names one, also when what somebody pressed is gone
 * since.
 */
import { useIsMutating, useMutation, useMutationState, useQuery, type QueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useState } from 'react';
import type { Update } from '#calls/app.ts';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { type Connection, useConnection, whyNot } from './connection.ts';
import type { Gives } from './router.ts';

export type Newer = Gives<'updates'>['updates'][number];

const HOUR = 60 * 60_000;
const NONE: readonly Newer[] = [];

/** The newer versions of extensions. None while nobody can tell, such as without a connection to the internet. */
export function useNewer(): readonly Newer[] {
  const { ask } = useConnection();
  const { data } = useQuery(
    ask.updates.queryOptions({}, { staleTime: HOUR, refetchInterval: HOUR, meta: { told: true } }),
  );
  return data?.updates ?? NONE;
}

/** The newer Glopper that is ready. Only the app has one. */
export function useNewGlopper(): Update | null {
  const [update, setUpdate] = useState<Update | null>(null);
  useEffect(() => window.glopper?.onUpdate(setUpdate), []);
  return update;
}

/** Asks again for all that says something about extensions, after one of them has changed. */
export const askAgain = ({ ask, queries }: Connection) =>
  Promise.all(
    [ask.installed, ask.updates, ask.project].map(({ queryKey }) =>
      queries.invalidateQueries({ queryKey: queryKey() }),
    ),
  );

const keyOf = (id: string) => ({ mutationKey: ['update', id], exact: true });
const ALL = { mutationKey: ['update all'] };

/** Why the last one failed no longer matters, since somebody does something else with it. */
export function forgetUpdate(queries: QueryClient, id: string): void {
  const all = queries.getMutationCache();
  for (const one of all.findAll({ ...keyOf(id), predicate: ({ state }) => state.status !== 'pending' }))
    all.remove(one);
}

/** Glopper itself updates one after the other, however many it is asked for, and also when the page is gone meanwhile. */
function start(connection: Connection, id: string, project: ProjectId | undefined): Promise<unknown> {
  const { ask, queries } = connection;
  forgetUpdate(queries, id);
  const { mutationKey } = keyOf(id);
  const options = ask.updateExtension.mutationOptions({ onSettled: () => askAgain(connection) });
  return queries
    .getMutationCache()
    .build(queries, { ...options, mutationKey, gcTime: Infinity })
    .execute({ id, project });
}

/** Whether somebody updates all there is, right now. */
export const useUpdatingAll = () => useIsMutating(ALL) > 0;

/** How the update of one extension goes. */
export function useUpdate(id: string, project: ProjectId | undefined) {
  const connection = useConnection();
  const isAll = useUpdatingAll();
  const last = useMutationState({ filters: keyOf(id), select: ({ state }) => state }).at(-1);
  const isUpdating = last?.status === 'pending';
  return {
    isUpdating,
    isBusy: isUpdating || isAll,
    failed: last?.error ? whyNot(last.error) : undefined,
    update: () => {
      start(connection, id, project).catch(() => {}); // `failed` says it
    },
  };
}

interface All {
  extensions: readonly string[];
  /** Whether Glopper is one of them. */
  restarts: boolean;
}

/**
 * Updates all of them. Extensions come first and Glopper last, since that closes the page. Whatever failed until then is tried
 * once more after the restart, because a new version can need the new Glopper.
 */
export function useUpdateAll(project: ProjectId | undefined) {
  const connection = useConnection();
  const { mutate } = useMutation({
    ...ALL,
    mutationFn: async ({ extensions, restarts }: All) => {
      const tried = extensions.map((id) =>
        start(connection, id, project).then(
          () => [],
          () => [id],
        ),
      );
      const failed = Promise.all(tried).then((all) => all.flat());
      await (restarts ? window.glopper?.restartToUpdate(failed) : failed);
    },
  });
  const finish = useEffectEvent((extensions: readonly string[]) => {
    if (extensions.length > 0) mutate({ extensions, restarts: false });
  });
  useEffect(() => {
    void window.glopper?.unfinished().then(finish);
  }, []);
  return mutate;
}
