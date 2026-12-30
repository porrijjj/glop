/**
 * Updates Glopper and extensions. How that goes shows in every place that names one, also when what somebody pressed is gone
 * since.
 */
import {
  useIsMutating,
  useMutation,
  useMutationState,
  useQuery,
  type Mutation,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useEffectEvent, useState } from 'react';
import type { Update } from '#calls/app.ts';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { type Connection, useConnection, whyNot } from './connection.ts';
import { failureOf, type Failure } from './failure.ts';
import { follow } from './notifications.ts';
import { isFinal } from './refused.ts';
import type { Gives } from './router.ts';

export type { Update };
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

export const notUpdatedTo = (version: string) => `Couldn’t update Glopper to ${version}`;

/**
 * The newer Glopper, by how far it is, and `why` somebody who wanted it doesn't have it. `isTold` is whether anybody knows if
 * there is one.
 */
export function useNewGlopper() {
  const [update, setUpdate] = useState<Update | null>();
  useEffect(() => window.glopper?.onUpdate(setUpdate), []);
  const when = (is: Update['is']) => (update?.is === is ? update : undefined);
  const stopped = update?.stopped;
  return {
    ready: when('ready'),
    coming: when('coming'),
    failed: when('failed'),
    stopped,
    why: update?.why ?? (stopped && `${notUpdatedTo(stopped.version)}. ${stopped.why}`),
    isTold: update !== undefined,
    isGoingOn: update?.isGoingOn === true,
  };
}

/** Looks for all of them right now. `why` is why it couldn't, until somebody looks anew. */
export function useLook() {
  const { ask, client, queries } = useConnection();
  const [why, setWhy] = useState<string>();
  const extensions = async () => {
    const data = await client.updates.query({ again: true });
    await queries.cancelQueries({ queryKey: ask.updates.queryKey() }); // an answer from before
    queries.setQueryData(ask.updates.queryKey({}), data);
    return data.why;
  };
  const { mutate, isPending: isLooking } = useMutation({
    mutationFn: () => Promise.all([window.glopper?.lookForUpdate(), extensions().catch(whyNot)]),
    onSuccess: (all) => {
      const [first, second] = new Set(all.filter((one) => one !== undefined)); // often the same for both
      setWhy(second === undefined ? first : `${first} ${second}`);
    },
  });
  return {
    why,
    isLooking,
    look: () => isLooking || mutate(),
    forget: () => setWhy(undefined),
  };
}

/** Asks again for all that says something about extensions, after one of them has changed. */
export const askAgain = ({ ask, queries }: Connection) =>
  Promise.all(
    [ask.installed, ask.updates, ask.project].map(({ queryKey }) =>
      queries.invalidateQueries({ queryKey: queryKey() }),
    ),
  );

const EACH = 'update';
const keyOf = (id: string) => ({ mutationKey: [EACH, id], exact: true });
const ALL = { mutationKey: ['update all'] };

const isOver = ({ state: { status, error } }: Mutation) => status !== 'pending' && !(error && isFinal(error));

/** Why the last one failed no longer matters, since somebody does something else with it, unless it stays so. */
export function forgetUpdate(queries: QueryClient, id: string): void {
  const all = queries.getMutationCache();
  for (const one of all.findAll({ ...keyOf(id), predicate: isOver })) all.remove(one);
}

/** An extension and the version that somebody updates it to. After a restart nobody knows more than its ID. */
type One = Pick<Newer, 'id'> & Partial<Pick<Newer, 'name' | 'version'>>;

const WORDS = { install: ['Installing', 'installed'], update: ['Updating', 'updated'] } as const;

/** Notifications says how that goes with one. */
export function followOne<T>(does: keyof typeof WORDS, { id, name = id, version }: One, work: Promise<T>): Promise<T> {
  const [goesOn, done] = WORDS[does];
  const to = version === undefined ? '' : ` to ${version}`;
  const job = {
    id: `${does} ${id}`,
    title: `${goesOn} ${name}${to}`,
    done: `${name} ${done}${to}`,
    failed: `Couldn’t ${does} ${name}${to}`,
  };
  return follow(job, work);
}

/** Glopper itself updates one after the other, however many it is asked for, and also when the page is gone meanwhile. */
function start(connection: Connection, one: One, project: ProjectId | undefined): Promise<unknown> {
  const { id, version } = one;
  const { ask, queries } = connection;
  forgetUpdate(queries, id);
  const { mutationKey } = keyOf(id);
  const options = ask.updateExtension.mutationOptions({ onSettled: () => askAgain(connection) });
  const work = queries
    .getMutationCache()
    .build(queries, { ...options, mutationKey, gcTime: Infinity, meta: { version } })
    .execute({ id, project });
  return followOne('update', one, work);
}

/** Whether somebody updates all there is, right now. A page that was loaded since then only knows it of Glopper. */
export function useUpdatingAll(): boolean {
  const { isGoingOn } = useNewGlopper();
  return useIsMutating(ALL) > 0 || isGoingOn;
}

interface Going {
  readonly isUpdating: boolean;
  /** Why it could not be updated to this very version. The next one can be better. */
  readonly failure: Failure | undefined;
}

/** Gives how the update of an extension goes. */
export function useUpdates(): (one: One) => Going {
  const all = useMutationState({
    filters: { mutationKey: [EACH] },
    select: ({ state, options: { mutationKey, meta } }) => ({
      state,
      id: mutationKey?.[1],
      version: meta?.['version'],
    }),
  });
  return ({ id, version }) => {
    const { state, version: tried } = all.findLast((one) => one.id === id) ?? {};
    const error = tried === undefined || tried === version ? state?.error : undefined;
    return { isUpdating: state?.status === 'pending', failure: error ? failureOf('update', error) : undefined };
  };
}

/** Updates one of them. */
export function useUpdate(project: ProjectId | undefined) {
  const connection = useConnection();
  return (one: One) => {
    start(connection, one, project).catch(() => {}); // its row says it
  };
}

interface All {
  extensions: readonly One[];
  /** Whether Glopper is one of them. */
  restarts: boolean;
}

/**
 * Updates all of them. Extensions come first and Glopper last, since that closes the page. Whatever failed until then is tried
 * once more after the restart, because a new version can need the new Glopper.
 */
export function useUpdateAll(project?: ProjectId) {
  const connection = useConnection();
  return useMutation({
    ...ALL,
    mutationFn: async ({ extensions, restarts }: All) => {
      const tried = extensions.map((one) =>
        start(connection, one, project).then(
          () => [],
          () => [one.id],
        ),
      );
      const failed = Promise.all(tried).then((all) => all.flat());
      await (restarts ? window.glopper?.restartToUpdate(failed) : failed);
    },
  }).mutate;
}

/** Tries those once more that failed before Glopper was updated. */
export function useUnfinished(updateAll: ReturnType<typeof useUpdateAll>): void {
  const finish = useEffectEvent((extensions: readonly string[]) => {
    if (extensions.length > 0) updateAll({ extensions: extensions.map((id) => ({ id })), restarts: false });
  });
  useEffect(() => {
    void window.glopper?.unfinished().then(finish);
  }, []);
}
