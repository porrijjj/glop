/** Says it when what is on the page may be old. */
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useLost, useRefused } from '#page/data/connection.ts';
import { useGoesOn } from '#page/data/notifications.ts';
import { sayLong } from '#page/pieces/words.ts';

const LOST = {
  id: 'lost',
  title: 'Connection lost',
  says: 'Reconnecting…',
  done: (seconds: number) => `Connection lost for ${sayLong(seconds)}`,
  isLoud: true,
};
const STUCK = {
  id: 'stuck',
  title: 'Can’t refresh',
  done: (seconds: number) => `Couldn’t refresh for ${sayLong(seconds)}`,
  isLoud: true,
};

/** `stopped` is set while Glopper says nothing of changes, with the reason if there is one. */
export function useOldData(project: ProjectId, stopped: { why?: string } | null) {
  const lost = useLost();
  const refused = useRefused();
  const isStuck = !lost && (stopped !== null || refused !== undefined);
  useGoesOn(lost ? LOST : null);
  useGoesOn(isStuck ? { ...STUCK, project, says: stopped ? stopped.why : refused?.message } : null);
}
