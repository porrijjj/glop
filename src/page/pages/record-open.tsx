/** An open record: its row of tabs, once it has more than Details, and under it what the open one holds. */
import type { ComponentProps } from 'react';
import type { Inside } from '#page/data/address.ts';
import { useShown } from '#page/views/record.tsx';
import { AddedTab } from './added-tab.tsx';
import { Details } from './details.tsx';
import { RecordRow } from './record-row.tsx';
import { addedTo, DETAILS, hasTabs } from './record-tabs.ts';
import { StageTabs } from './stage-tabs.tsx';
import { openAt } from './subtabs.ts';

interface Props extends ComponentProps<typeof Details> {
  /** What the address says is open in it. */
  inside: Inside;
  /** Where something else in it opens. */
  to: (change: Inside) => string;
}

/** An address that names no tab this record has opens an asset at its furthest stage, and any other record at Details. */
export function RecordOpen({ known, place, inside, to, toOrigin }: Props) {
  const { asset, row, files = [] } = known;
  const shown = useShown()(known.names);
  const given = { record: row, files, shown, known, toOrigin };
  const added = addedTo(shown, known);
  const tab = added.find(({ id }) => id === inside.in);
  const stage = tab || inside.in === DETAILS.id || !asset ? null : openAt(asset, inside);
  const open = tab?.id ?? (stage ? String(stage.stage.id) : DETAILS.id);
  return (
    <>
      {hasTabs(shown, known) && <RecordRow {...{ shown, added, open, to }} stages={asset?.stages ?? []} />}
      {tab && <AddedTab key={open} {...{ tab, given }} place={`${place}/${open}`} />}
      {asset && stage && <StageTabs {...{ given, asset, place, to }} open={stage} />}
      {!tab && !stage && <Details {...{ known, place, toOrigin }} />}
    </>
  );
}
