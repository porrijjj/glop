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
import { useWhereOpen } from './where-open.ts';

interface Props extends Omit<ComponentProps<typeof Details>, 'at'> {
  /** What the address says is open in it. */
  inside: Inside;
  /** Where something else in it opens. */
  to: (change: Inside) => string;
}

export function RecordOpen({ known, place, inside, to }: Props) {
  const { workflow, row, files = [] } = known;
  const shown = useShown()(known.names);
  const given = { record: row, files, shown, known };
  const added = addedTo(shown, known);
  const open = useWhereOpen({ known, shown, added }, inside);
  const tab = added.find(({ id }) => id === open);
  const stage = tab || open === DETAILS.id || !workflow ? null : openAt(workflow, { ...inside, step: open });
  return (
    <>
      {hasTabs(shown, known) && <RecordRow {...{ shown, added, open, to }} workflow={workflow} />}
      {tab && <AddedTab key={open} {...{ tab, given }} place={`${place}/${open}`} />}
      {workflow && stage && <StageHere {...{ given, workflow, place, to, inside }} open={stage} />}
      {!tab && !stage && <Details {...{ known, place }} at={inside.at} />}
    </>
  );
}
