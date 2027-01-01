/** The heading that somebody came for, in the text of an open record. */
import { useEffect, useMemo, useState } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { readPlace } from '#page/data/address.ts';
import type { Wanted } from '#page/pieces/headings.ts';

/** Whether a link opens this record at a heading. */
function leadsInto(record: RecordId, hash: string): boolean {
  const { on, heading, over = [] } = readPlace(hash);
  const top = over.at(-1) ?? { kind: 'record', record: on, heading };
  return top.kind === 'record' && top.record === record && top.heading !== undefined;
}

/** It is another one each time somebody presses a link to it, since the address can stay the same then. */
export function useWantedHeading(record: RecordId, heading: string | undefined): Wanted | undefined {
  const [times, press] = useState(0);
  useEffect(() => {
    const again = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      const isElsewhere = event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey;
      if (link && !isElsewhere && leadsInto(record, link.hash)) press((before) => before + 1);
    };
    addEventListener('click', again);
    return () => removeEventListener('click', again);
  }, [record]);
  return useMemo(() => (heading === undefined ? undefined : { heading, times }), [heading, times]);
}
