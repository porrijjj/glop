/** The open stage of an asset: its subtabs, and under them what the open one holds. */
import { useState } from 'react';
import type { Inside } from '#page/data/address.ts';
import { Tabs } from '#page/pieces/tabs.tsx';
import type { GivenSection } from '#page/views/section-code.ts';
import type { Asset } from '#page/views/steps.ts';
import { type openAt, saidOf } from './subtabs.ts';

interface Props {
  given: GivenSection;
  asset: Asset;
  open: NonNullable<ReturnType<typeof openAt>>;
  /** Where the page remembers what somebody did in the asset. */
  place: string;
  /** Where something else in it opens. */
  to: (change: Inside) => string;
}

export function StageTabs({ given: { shown, record }, asset, open, place, to }: Props) {
  const [above, setAbove] = useState<Element | null>(null);
  return (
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
        record={record.id}
        place={`${place}/${open.at}`}
      />
    </>
  );
}
