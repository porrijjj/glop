/** Says it when what is on the page may be old. */
import { useLost, useRefused } from '#page/data/connection.ts';
import { useToastWhile } from '#page/pieces/toasts.ts';

/** `stopped` is set while Glopper says nothing of changes, with the reason if there is one. */
export function useOldData(stopped: { why?: string } | null) {
  const lost = useLost();
  const refused = useRefused();
  const isOld = lost || stopped !== null || refused !== undefined;
  const why = stopped ? stopped.why : refused?.message;
  const says = lost ? { title: 'Connection lost', says: 'Reconnecting…' } : { title: 'Can’t refresh', says: why };
  useToastWhile('old-data', isOld ? says : null);
}
