/** An open asset: Details and its stages in one row of tabs, and under them what the open stage holds. */
import { useState } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import type { Place } from '#page/data/address.ts';
import type { Known } from '#page/data/record.ts';
import { Tabs } from '#page/pieces/tabs.tsx';
import { stageIn } from '#page/views/facts.tsx';
import { useShown } from '#page/views/record.tsx';
import type { Asset } from '#page/views/steps.ts';
import { Details } from './details.tsx';
import { DETAILS, openAt, saidOf } from './subtabs.ts';

interface Props {
  known: Known;
  asset: Asset;
  /** Where the page remembers what somebody did in it. */
  place: string;
  /** What the address says is open in it. */
  inside: Pick<Place, 'step' | 'sub'>;
  /** Where something else in it opens. */
  to: (change: Pick<Place, 'step' | 'sub'>) => string;
  /** Where the record it was forked from opens. */
  toOrigin: (record: RecordId) => string;
}

export function AssetOpen({ known, asset, place, inside, to, toOrigin }: Props) {
  const shown = useShown()(known.names);
  const [above, setAbove] = useState<Element | null>(null);
  const open = openAt(asset, inside);
  return (
    <>
      {asset.stages.length > 0 && (
        <Tabs
          look="stages"
          label="Details and stages"
          open={open ? String(open.stage.id) : DETAILS.id}
          tabs={[
            { ...DETAILS, href: to({ sub: DETAILS.id }) },
            ...asset.stages.map((stage) => {
              const { name, says, tone } = stageIn(shown, stage);
              const id = String(stage.id);
              const href = to({ step: id, sub: undefined });
              return { id, name, title: says, ...(tone && { tone }), ...(stage.started && { href }) };
            }),
          ]}
        />
      )}
      {open ? (
        <>
          <Tabs
            label="Subtabs"
            open={open.sub.id}
            tabs={open.subs.map((sub) => ({ id: sub.id, name: sub.name, href: to({ sub: saidOf(sub) }) }))}
            end={<span ref={setAbove} className="contents" />}
          />
          <open.sub.Code
            key={open.at}
            {...{ shown, asset, above }}
            {...open.holds}
            record={known.row.id}
            place={`${place}/${open.at}`}
          />
        </>
      ) : (
        <Details known={known} place={place} toOrigin={toOrigin} />
      )}
    </>
  );
}
