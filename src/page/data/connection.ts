/** The one connection to Glopper, for whatever on the page asks it something. */
import { createContext, use, useSyncExternalStore } from 'react';
import { TRPCClientError } from '@trpc/client';
import type { connect } from './connect.ts';
import { isRefused } from './refused.ts';

export type Connection = ReturnType<typeof connect>;
export type Client = Connection['client'];

/** Why something could not be sent. Whatever is sent has an ID or says all of it, so Glopper never does it twice. */
export const whyNot = (error: { readonly message: string }): string =>
  error instanceof TRPCClientError && !isRefused(error) ? 'Connection lost. Try again.' : error.message;

export const ConnectionContext = createContext<Connection | null>(null);

export function useConnection() {
  const connection = use(ConnectionContext);
  if (!connection) throw new Error('Nothing here is inside a ConnectionContext');
  return connection;
}

/** Whether Glopper can't be reached, as opposed to not yet. */
export function isLost(state: Connection['state']): boolean {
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
