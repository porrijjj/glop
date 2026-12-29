/** The one connection to Glopper, and what is held of its answers. */
import { notifyManager, QueryClient, type Query } from '@tanstack/react-query';
import { createTRPCClient, createWSClient, routerType, TRPCClientError, wsLink } from '@trpc/client';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import { createContext, use, useSyncExternalStore } from 'react';
import type { ProjectId, RecordId } from '#calls/shapes/ids.ts';
import { askAsAnother, isOfVersion } from './as-another.ts';
import { isRefused } from './refused.ts';
import type { Router } from './router.ts';
import { Unsent } from './unsent.ts';

/** All that is sent is plain JSON already. */
const asIs = { serialize: (data: unknown) => data, deserialize: (data: unknown) => data };

const wait = (tries: number) => Math.min(250 * 2 ** tries, 2000);

/** Why something could not be sent. Whatever is sent has an ID or says all of it, so Glopper never does it twice. */
export const whyNot = (error: { readonly message: string }) =>
  error instanceof TRPCClientError && !isRefused(error) ? 'Connection lost. Try again.' : error.message;

export function connect(address: string) {
  const socket = createWSClient({
    url: address,
    retryDelayMs: wait,
    // One that says nothing any more is closed and opened again
    keepAlive: { enabled: true, intervalMs: 10_000, pongTimeoutMs: 10_000 },
  });
  const client = createTRPCClient({
    router: routerType<Router>(),
    links: [wsLink({ client: socket, transformer: asIs })],
  });
  const queries = new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: 'always', // Glopper is on this computer, so it doesn't matter whether that is online
        staleTime: Infinity, // Glopper says when something has changed
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: (_, error) => !isRefused(error),
        retryDelay: wait,
      },
      mutations: { networkMode: 'always' },
    },
  });
  const ask = createTRPCOptionsProxy<Router>({ client, queryClient: queries });
  askAsAnother(queries, ask);
  const unsent = new Map<string, Unsent>();
  return {
    client,
    queries,
    /** What a user writes in a project. */
    unsentBy: (by: RecordId, project: ProjectId) => {
      const name = JSON.stringify([by, project]);
      const known = unsent.get(name) ?? new Unsent(client, { by, project }, () => isLost(socket.connectionState));
      unsent.set(name, known);
      return known;
    },
    ask,
    refresh: refresher(queries),
    refusals: keepRefusals(queries),
    state: socket.connectionState,
    close: () => {
      for (const one of unsent.values()) one.leave();
      return socket.close();
    },
  };
}

export type Connection = ReturnType<typeof connect>;
export type Client = Connection['client'];

const shows = (query: Query) => query.isActive() && isOfVersion(query.state.data);

/**
 * Asks again for whatever is on screen and isn't from this version, or doesn't say from which it is. What isn't on screen
 * follows when it is shown. It is done once nothing of the project on screen is from before. All else, such as what a website is
 * asked for, can take long and shows nothing of the change.
 */
function refresher(queries: QueryClient) {
  const cache = queries.getQueryCache();
  const missed = new Map<string, () => void>(); // was on its way when a new version came, so it may be from before
  let now: string;

  const old = ({ state: { data, status, fetchStatus } }: Query) => {
    if (fetchStatus !== 'idle' || (data === undefined && status !== 'error')) return false;
    return status === 'error' || !isOfVersion(data) || data.version !== now;
  };
  // All in one go, because each goes through everything that is held
  const again = (which: (query: Query) => boolean) => queries.invalidateQueries({ predicate: which });
  const taken = (hash: string) => {
    const done = missed.get(hash);
    missed.delete(hash);
    return done;
  };
  const follow = async (hash: string, done: () => void) => {
    await again((query) => query.queryHash === hash && old(query));
    done();
  };
  cache.subscribe(({ type, query: { queryHash, state } }) => {
    if (type === 'removed') taken(queryHash)?.();
    if (type !== 'updated' || state.fetchStatus !== 'idle') return;
    const done = taken(queryHash);
    if (done) void follow(queryHash, done);
  });
  return async (version: string) => {
    now = version;
    const going = cache.getAll().filter(({ state }) => state.fetchStatus !== 'idle');
    const arrived = going.map((query) => {
      const { queryHash } = query;
      const { promise, resolve } = Promise.withResolvers<void>();
      const before = missed.get(queryHash);
      missed.set(queryHash, () => {
        before?.();
        resolve();
      });
      return shows(query) && promise;
    });
    const shown = again((query) => shows(query) && old(query));
    void again(old);
    await Promise.all([shown, ...arrived]);
    const { promise: isDrawn, resolve } = Promise.withResolvers<void>();
    notifyManager.schedule(resolve); // right after the page has heard of the answers
    await isDrawn;
  };
}

/**
 * What is on screen from before, because Glopper refused to bring it up to date. A question with `told` in its `meta`
 * is left out, since what asked it says so in its own place.
 */
function keepRefusals(queries: QueryClient) {
  const all = new Map<string, Error>();
  const changes = new EventTarget();
  queries.getQueryCache().subscribe(({ query }) => {
    const { queryHash, state, meta } = query;
    const shown = state.data !== undefined && query.getObserversCount() > 0;
    const error: unknown = shown && meta?.['told'] !== true ? state.error : null;
    if (error instanceof Error === all.has(queryHash)) return;
    if (error instanceof Error) all.set(queryHash, error);
    else all.delete(queryHash);
    changes.dispatchEvent(new Event('change'));
  });
  return {
    subscribe: (changed: () => void) => {
      changes.addEventListener('change', changed);
      return () => changes.removeEventListener('change', changed);
    },
    first: () => all.values().next().value,
  };
}

export const ConnectionContext = createContext<Connection | null>(null);

export function useConnection() {
  const connection = use(ConnectionContext);
  if (!connection) throw new Error('Nothing here is inside a ConnectionContext');
  return connection;
}

/** Whether Glopper can't be reached, as opposed to not yet. */
function isLost(state: ReturnType<typeof createWSClient>['connectionState']): boolean {
  const now = state.get();
  return now.state === 'connecting' && now.error !== null;
}

export function useLost() {
  const { state } = useConnection();
  return useSyncExternalStore(
    (changed) => {
      const watching = state.subscribe({ next: changed });
      return () => watching.unsubscribe();
    },
    () => isLost(state),
  );
}

/** Why something on screen may be old although Glopper can be reached. */
export function useRefused() {
  const { refusals } = useConnection();
  return useSyncExternalStore(refusals.subscribe, refusals.first);
}
