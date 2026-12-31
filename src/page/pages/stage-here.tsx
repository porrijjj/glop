/** The open stage of a record. One that only has the files of the same stage of one other record shows that, as it is there. */
import type { ComponentProps } from 'react';
import type { Inside } from '#page/data/address.ts';
import { useRecord } from '#page/data/record.ts';
import { useShown } from '#page/views/record.tsx';
import { standIns, type Used } from '#page/views/steps.ts';
import { From, MadeFrom } from '#page/views/used.tsx';
import { StageTabs } from './stage-tabs.tsx';
import { openAt } from './subtabs.ts';

interface Props extends Omit<ComponentProps<typeof StageTabs>, 'about'> {
  inside: Inside;
}

export function StageHere({ inside, ...own }: Props) {
  const { whole } = own.open.holds;
  const [used, ...others] = whole?.onlyUses ? standIns(whole) : [];
  // A part there is not all there is of its stage
  if (used && others.length === 0 && !used.at.includes('.')) return <StageUsed {...{ inside, used, own }} />;
  return <StageTabs {...own} about={<MadeFrom shown={own.given.shown} step={whole} />} />;
}

function StageUsed({ inside, used, own }: { inside: Inside; used: Used; own: Omit<Props, 'inside'> }) {
  const { data: known } = useRecord(used.record);
  const shownWith = useShown();
  const open = known?.workflow && openAt(known.workflow, { ...inside, step: String(own.open.stage.id) });
  if (!known?.workflow || !open) return null;
  // Nobody has begun it there, so there is nothing to show of it
  if (open.stage.id !== own.open.stage.id) return <StageTabs {...own} about={null} />;
  const { row, workflow, files = [], names } = known;
  const given = { record: row, files, shown: shownWith(names), known };
  return (
    <StageTabs
      {...{ given, workflow, open }}
      to={own.to}
      place={`${own.place}/${used.record}`}
      about={<From shown={own.given.shown} used={used} />}
    />
  );
}
