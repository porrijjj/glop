/** The parts of an asset at one stage, each as the first file it has. */
import type { RecordId } from '#calls/shapes/ids.ts';
import { toAddress, usePlace, withLink } from '#page/data/address.ts';
import { useRecord, type Known } from '#page/data/record.ts';
import { Tile } from '#page/pieces/shelf.tsx';
import { Skeleton, SkeletonBox } from '#page/pieces/skeleton.tsx';
import { Thumb } from '#page/pieces/thumb.tsx';
import { FileTile } from './files.tsx';
import { Grouped } from './grouped.tsx';
import { mainOf, standIns, type stepsAt } from './steps.ts';

interface Props {
  place: string;
  record: RecordId;
  parts: ReturnType<typeof stepsAt>['parts'];
  /** Each holds several files, so a part opens with all of them. So does one that uses others. */
  several: boolean;
}

export function PartsShelf({ place, parts, ...props }: Props) {
  const tiles = parts.map(({ step, name }) => ({
    id: step.id,
    workflowProgress: step.workflowProgress,
    tile: <PartTile key={step.id} {...props} step={step} name={name} />,
  }));
  return <Grouped place={place} all={tiles} />;
}

/** Nobody can say what there is in work that is Invalid. */
const absentIn = (known: Known | undefined) =>
  known && !known.workflow ? { says: `${known.row.name} is Invalid`, bad: true } : { says: 'No files yet' };

/** One without files of its own shows the first that it uses. */
function PartTile({ record, several, step, name }: Omit<Props, 'place' | 'parts'> & Props['parts'][number]) {
  const here = usePlace();
  const [used] = standIns(step);
  const { data, error } = useRecord(used?.record);
  const theirs = data?.workflow?.steps.find(({ id }) => id === used?.at)?.files ?? [];
  const file = mainOf(step.files) ?? mainOf(theirs);
  const comments = step.files.reduce((sum, one) => sum + (one.comments ?? 0), 0);
  const part = toAddress(withLink(here, { kind: 'part', record, step: step.id }));
  const isWhole = several || used !== undefined;
  if (!file)
    return (
      <Tile name={name} {...(isWhole && { href: part })}>
        {used && !data && !error ? (
          <Skeleton>
            <SkeletonBox size="aspect-tile" />
          </Skeleton>
        ) : (
          <Thumb place="tile" preview={null} icon="file" absent={absentIn(data)} />
        )}
      </Tile>
    );
  const href = isWhole ? part : toAddress(withLink(here, { kind: 'file', path: file.path }));
  return <FileTile file={file} name={name} href={href} comments={comments} />;
}
