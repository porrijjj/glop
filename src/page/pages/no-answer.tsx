/**
 * In place of what glopper hasn't answered: nothing, since that comes at once, and why it doesn't while glopper isn't
 * running.
 */
import { useLost } from '#page/data/connection.ts';
import { Loading } from '#page/pieces/loading.tsx';
import { Says } from '#page/pieces/says.tsx';

export const NOT_RUNNING = 'glopper isn’t running. This page will reconnect automatically when glopper starts.';

interface Props {
  /** What glopper said isn't there any more. */
  gone?: 'record' | 'part' | 'file' | false;
  /** It says that it is coming when it takes longer. Elsewhere, what is around it does. */
  coming?: boolean;
}

export function NoAnswer({ gone = false, coming = false }: Props) {
  const lost = useLost();
  if (gone !== false) return <Says>This {gone} is no longer available.</Says>;
  if (lost) return <Says>{NOT_RUNNING}</Says>;
  return coming ? (
    <div className="relative min-h-0 flex-1">
      <Loading loading icon="file" clear>
        {null}
      </Loading>
    </div>
  ) : null;
}
