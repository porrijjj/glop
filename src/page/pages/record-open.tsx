/** An open record: its row of tabs, once it has more than Details, and under it what the open one holds. */
import type { ComponentProps } from 'react';
import type { Inside } from '#page/data/address.ts';
import { useShown } from '#page/views/record.tsx';
import { AddedTab } from './added-tab.tsx';
import { Details } from './details.tsx';
import { RecordRow } from './record-row.tsx';
import { addedTo, DETAILS, hasTabs } from './record-tabs.ts';
import { belowAt, StageBelow } from './stage-below.tsx';
import { StageTabs } from './stage-tabs.tsx';
import { openAt } from './subtabs.ts';

interface Props extends Omit<ComponentProps<typeof Details>, 'at'> {
  /** What the address says is open in it. */
  inside: Inside;
  /** Where something else in it opens. */
  to: (change: Inside) => string;
}

/**
 * An address that names no tab this record has opens an asset at its furthest stage, and any other record at Details. Its
 * Activity is there too, so one that names a line of it opens Details.
 */
export function RecordOpen({ known, place, inside, to, toOrigin }: Props) {
  const { workflow, row, files = [] } = known;
  const shown = useShown()(known.names);
  const given = { record: row, files, shown, known, toOrigin };
  const added = addedTo(shown, known);
  const tab = added.find(({ id }) => id === inside.in);
  const isDetails = inside.in === DETAILS.id || inside.at !== undefined;
  const stage = tab || isDetails || !workflow ? null : openAt(workflow, inside);
  const below = tab || isDetails ? undefined : belowAt(workflow, inside);
  const open = tab?.id ?? (below ? String(below.id) : stage ? String(stage.stage.id) : DETAILS.id);
  return (
    <>
      {hasTabs(shown, known) && <RecordRow {...{ shown, added, open, to }} workflow={workflow} />}
      {tab && <AddedTab key={open} {...{ tab, given }} place={`${place}/${open}`} />}
      {below && <StageBelow key={open} {...{ inside, place, to, toOrigin }} record={below.record} />}
      {workflow && stage && !below && <StageTabs {...{ given, workflow, place, to }} open={stage} />}
      {!tab && !stage && !below && <Details {...{ known, place, toOrigin }} at={inside.at} />}
    </>
  );
}
