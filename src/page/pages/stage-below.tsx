/** A stage that a fork has from below, as it is in the work that goes through it. */
import type { RecordId } from '#calls/shapes/ids.ts';
import type { Inside } from '#page/data/address.ts';
import { useRecord } from '#page/data/record.ts';
import { RecordLink, useShown } from '#page/views/record.tsx';
import type { GivenSection } from '#page/views/section-code.ts';
import type { Workflow } from '#page/views/steps.ts';
import { StageTabs } from './stage-tabs.tsx';
import { openAt } from './subtabs.ts';

/** The one an address names. */
export const belowAt = (workflow: Workflow | undefined, { step }: Inside) =>
  workflow?.forkedFrom?.stages.find(({ id, started }) => started && String(id) === step);

interface Props extends Pick<GivenSection, 'toOrigin'> {
  record: RecordId;
  inside: Inside;
  place: string;
  to: (change: Inside) => string;
}

export function StageBelow({ record, inside, place, to, toOrigin }: Props) {
  const { data: known } = useRecord(record);
  const shownWith = useShown();
  const open = known?.workflow && openAt(known.workflow, inside);
  if (!known?.workflow || !open) return null;
  const { row, workflow, files = [], names } = known;
  const shown = { ...shownWith(names), hrefOf: toOrigin };
  return (
    <StageTabs
      {...{ workflow, open, to }}
      given={{ record: row, files, shown, known, toOrigin }}
      place={`${place}/${record}`}
      from={
        <span>
          From <RecordLink {...{ shown, row }} />
        </span>
      }
    />
  );
}
