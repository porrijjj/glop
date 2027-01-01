/** The open stage of a record: its subtabs, and under them what the open one holds. */
import { type ReactNode, useState } from 'react';
import type { Inside } from '#page/data/address.ts';
import { Tabs } from '#page/pieces/tabs.tsx';
import type { GivenSection } from '#page/views/section-code.ts';
import type { Workflow } from '#page/views/steps.ts';
import { type openAt, saidOf } from './subtabs.ts';

interface Props {
  given: GivenSection;
  workflow: Workflow;
  open: NonNullable<ReturnType<typeof openAt>>;
  /** Where the page remembers what somebody did in the record. */
  place: string;
  /** Where something else in it opens. */
  to: (change: Inside) => string;
  /** What it has from other work. */
  about: ReactNode;
}

export function StageTabs({ given: { shown, record }, workflow, open, place, to, about }: Props) {
  const [above, setAbove] = useState<Element | null>(null);
  return (
    <>
      <Tabs
        label="Subtabs"
        open={open.sub.id}
        tabs={open.subs.map((sub) => ({ id: sub.id, name: sub.name, href: to({ sub: saidOf(sub) }) }))}
        about={about}
        end={<span ref={setAbove} className="contents" />}
      />
      <open.sub.Code
        key={open.at}
        {...{ shown, record, workflow, above }}
        {...open.holds}
        place={`${place}/${open.at}`}
      />
    </>
  );
}
