/** An open record: its row of tabs, once it has more than Details, and under it what the open one holds. */
import type { ComponentProps } from 'react';
import type { Inside } from '#page/data/address.ts';
import { useShown } from '#page/views/record.tsx';
import { AddedTab } from './added-tab.tsx';
import { Details } from './details.tsx';
import { RecordRow } from './record-row.tsx';
import { addedTo, DETAILS, hasTabs } from './record-tabs.ts';
import { StageHere } from './stage-here.tsx';
import { openAt } from './subtabs.ts';

interface Props extends Omit<ComponentProps<typeof Details>, 'at' | 'heading'> {
  /** What the address says is open in it. */
  inside: Inside;
  /** Where something else in it opens. */
  to: (change: Inside) => string;
}

/**
 * An address that names no tab this record has opens an asset at its furthest stage, and any other record at Details. Its
 * Activity and its text are there too, so one that names a line or a heading of them opens Details.
 */
export function RecordOpen({ known, place, inside, to }: Props) {
  const { workflow, row, files = [] } = known;
  const shown = useShown()(known.names);
  const given = { record: row, files, shown, known };
  const added = addedTo(shown, known);
  const tab = added.find(({ id }) => id === inside.in);
  const isDetails = inside.in === DETAILS.id || (inside.at ?? inside.heading) !== undefined;
  const stage = tab || isDetails || !workflow ? null : openAt(workflow, inside);
  const open = tab?.id ?? (stage ? String(stage.stage.id) : DETAILS.id);
  return (
    <>
      {hasTabs(shown, known) && <RecordRow {...{ shown, added, open, to }} workflow={workflow} />}
      {tab && <AddedTab key={open} {...{ tab, given }} place={`${place}/${open}`} />}
      {workflow && stage && <StageHere {...{ given, workflow, place, to, inside }} open={stage} />}
      {!tab && !stage && <Details {...{ known, place }} at={inside.at} heading={inside.heading} />}
    </>
  );
}
