/** What the step below holds, under what a fork has of its own at the same stage. */
import type { RecordId } from '#calls/shapes/ids.ts';
import { useRecord } from '#page/data/record.ts';
import { GroupHeading } from '#page/pieces/heading.tsx';
import { Tiles } from '#page/pieces/shelf.tsx';
import { FileTile } from '#page/views/files.tsx';
import { useOpened } from '#page/views/folds.ts';
import { signOf, useLinks, useSetupById } from '#page/views/named.ts';
import type { Stage, Workflow } from '#page/views/steps.ts';

interface Props {
  place: string;
  workflow: Workflow;
  stage: Stage;
}

export function ShelfBelow({ place, workflow: { forkedFrom: on }, stage }: Props) {
  if (stage.several !== true || !on || !on.again) return null;
  return <Files place={place} record={on.record} step={on.at} />;
}

function Files({ place, record, step }: { place: string; record: RecordId; step: string }) {
  const { data: known } = useRecord(record);
  const byId = useSetupById();
  const { linkTo } = useLinks();
  const fold = useOpened(place)('below', true);
  const files = known?.workflow?.steps.find(({ id }) => id === step)?.files ?? [];
  if (!known || files.length === 0) return null;
  const { row } = known;
  return (
    <section aria-label={`From ${row.name}`}>
      <GroupHeading
        name={row.name}
        before="From"
        record={{ href: linkTo(record), sign: signOf(byId, row) }}
        count={files.length}
        first={false}
        {...fold}
      >
        {null}
      </GroupHeading>
      {fold.open && (
        <div className="pb-5">
          <Tiles>
            {files.map((file) => (
              <FileTile key={file.path} file={file} />
            ))}
          </Tiles>
        </div>
      )}
    </section>
  );
}
