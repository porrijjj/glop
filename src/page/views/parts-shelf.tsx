/** The parts of an asset at one stage, each as the first file it has. */
import type { RecordId } from '#calls/shapes/ids.ts';
import { toAddress, usePlace, withLink } from '#page/data/address.ts';
import { Tile } from '#page/pieces/shelf.tsx';
import { Thumb } from '#page/pieces/thumb.tsx';
import { FileTile } from './files.tsx';
import { Grouped } from './grouped.tsx';
import { mainOf, type stepsAt } from './steps.ts';

interface Props {
  place: string;
  record: RecordId;
  parts: ReturnType<typeof stepsAt>['parts'];
  /** Each holds several files, so a part opens with all of them. */
  several: boolean;
}

export function PartsShelf({ place, record, parts, several }: Props) {
  const here = usePlace();
  const tiles = parts.map(({ step, name }) => {
    const file = mainOf(step.files);
    const comments = step.files.reduce((sum, one) => sum + (one.comments ?? 0), 0);
    const part = toAddress(withLink(here, { kind: 'part', record, step: step.id }));
    const href = several || !file ? part : toAddress(withLink(here, { kind: 'file', path: file.path }));
    const tile = file ? (
      <FileTile key={step.id} file={file} name={name} href={href} comments={comments} />
    ) : (
      <Tile key={step.id} name={name} {...(several && { href })}>
        <Thumb place="tile" preview={null} icon="file" absent={{ says: 'No files yet' }} />
      </Tile>
    );
    return { id: step.id, workflowProgress: step.workflowProgress, tile };
  });
  return <Grouped place={place} all={tiles} />;
}
