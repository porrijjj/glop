/** The tabs of an open record. Details comes first, then the added ones, and then the stages of an asset. */
import type { Known } from '#page/data/record.ts';
import { hasDrawn } from '#page/views/drawn-section.tsx';
import type { Shown } from '#page/views/facts.tsx';
import { hasList, type Section } from '#page/views/section-code.ts';

export const DETAILS = { id: 'details', name: 'Details' } as const;

/** Those that it has besides Details and its stages. One is there only when a section like it would be. */
export const addedTo = (shown: Shown, known: Known): Section[] =>
  shown.byId.setup.recordTabs.filter((one) =>
    one.tab ? hasList(shown, known, one) : hasDrawn(one, { known, record: known.row, shown }),
  );

/** Whether it has more than Details. Without that there is no row of tabs. */
export const hasTabs = (shown: Shown, known: Known): boolean =>
  (known.workflow?.stages.length ?? 0) > 0 || addedTo(shown, known).length > 0;
