/** In place of what glop hasn't answered: nothing, since that comes at once, and why it doesn't while glop isn't running. */
import { useLost } from '#page/data/connection.ts';
import { Says } from '#page/pieces/says.tsx';

export const NOT_RUNNING = 'glop isn’t running. This page will reconnect automatically when glop starts.';

/** `gone` is what glop said isn't there any more. */
export function NoAnswer({ gone = false }: { gone?: 'record' | 'part' | 'file' | false }) {
  const lost = useLost();
  if (gone !== false) return <Says>This {gone} is no longer available.</Says>;
  return lost ? <Says>{NOT_RUNNING}</Says> : null;
}
