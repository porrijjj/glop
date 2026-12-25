/** The one connection to glop, and what is held of its answers. */
import { QueryClient } from '@tanstack/react-query';
import { createTRPCClient, createWSClient, routerType, TRPCClientError, wsLink } from '@trpc/client';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import { createContext, use, useSyncExternalStore } from 'react';
import type { Router } from './router.ts';

/** All that is sent is plain JSON already. */
const asIs = { serialize: (data: unknown) => data, deserialize: (data: unknown) => data };

const wait = (tries: number) => Math.min(250 * 2 ** tries, 2000);

/** Whether glop said no itself. Without an answer from it, asking again helps. */
const refused = (error: Error) => error instanceof TRPCClientError && Boolean(error.data);

export function connect(address: string) {
  const socket = createWSClient({ url: address, retryDelayMs: wait });
  const client = createTRPCClient({
    router: routerType<Router>(),
    links: [wsLink({ client: socket, transformer: asIs })],
  });
  const queries = new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: 'always', // glop is on this computer, so it doesn't matter whether that is online
        staleTime: Infinity, // glop says when something has changed
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: (_, error) => !refused(error),
        retryDelay: wait,
      },
      mutations: { networkMode: 'always' },
    },
  });
  return {
    client,
    queries,
    ask: createTRPCOptionsProxy<Router>({ client, queryClient: queries }),
    refresh: refresher(queries),
    state: socket.connectionState,
    close: () => socket.close(),
  };
}

export type Connection = ReturnType<typeof connect>;
export type Client = Connection['client'];

/** Asks again for whatever is on screen and isn't from this version. What isn't on screen follows when it is shown. */
function refresher(queries: QueryClient) {
  const cache = queries.getQueryCache();
  const missed = new Set<string>(); // was on its way when a new version came, so it may be from before
  let now: string;

  const again = (hash: string) => {
    const { queryKey, state } = cache.get(hash) ?? {};
    if (!queryKey || !state) return;
    const { data } = state;
    const old = typeof data === 'object' && data !== null && 'version' in data && data.version !== now;
    if (old || state.status === 'error') void queries.invalidateQueries({ queryKey, exact: true });
  };
  cache.subscribe(({ type, query: { queryHash, state } }) => {
    if (type === 'removed') missed.delete(queryHash);
    if (type === 'updated' && state.fetchStatus === 'idle' && missed.delete(queryHash)) again(queryHash);
  });
  return (version: string) => {
    now = version;
    for (const { queryHash, state } of cache.getAll()) {
      if (state.fetchStatus === 'idle') again(queryHash);
      else missed.add(queryHash);
    }
  };
}

export const ConnectionContext = createContext<Connection | null>(null);

export function useConnection() {
  const connection = use(ConnectionContext);
  if (!connection) throw new Error('Nothing here is inside a ConnectionContext');
  return connection;
}

/** Whether glop can't be reached, as opposed to not yet. */
export function useLost() {
  const { state } = useConnection();
  return useSyncExternalStore(
    (changed) => {
      const watching = state.subscribe({ next: changed });
      return () => watching.unsubscribe();
    },
    () => state.get().state === 'connecting' && state.get().error !== null,
  );
}
