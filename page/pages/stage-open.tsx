/** What one stage of an asset holds: what was made for the whole of it, what was found, or its parts. */
import type { ReactNode } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { Room } from '#page/pieces/room.tsx';
import type { Shown } from '#page/views/facts.tsx';
import { Found } from '#page/views/found.tsx';
import { Kept } from '#page/views/kept.tsx';
import { PartsShelf } from '#page/views/parts-shelf.tsx';
import { madeFor, type Asset, type openAt } from '#page/views/steps.ts';
import { StepFile } from './step-file.tsx';
import { StepHolds } from './step-holds.tsx';

interface Props extends NonNullable<ReturnType<typeof openAt>> {
  shown: Shown;
  asset: Asset;
  record: RecordId;
  /** Where the page remembers what somebody did in the asset. */
  place: string;
  /** Where the buttons of a file go. */
  above: Element | null;
}

export function StageOpen({ shown, asset, stage, whole, parts, sub, record, place, above }: Props) {
  const at = `${place}/${String(stage.id)}/${sub}`;
  const inRoom = (holds: ReactNode, kind: 'stage' | 'shelf') => (
    <Room key={at} kind={kind}>
      <Kept place={at} />
      {holds}
    </Room>
  );
  const several = stage.several === true;
  if (sub === 'validations') return inRoom(<Found {...{ shown, asset, stage, whole, parts }} place={at} />, 'stage');
  if (sub === 'parts') return inRoom(<PartsShelf {...{ record, parts, several }} place={at} />, 'shelf');
  const hasFiles = whole !== undefined && madeFor(whole).length > 0;
  if (several || !hasFiles)
    return inRoom(<StepHolds {...{ shown, asset, stage }} step={whole} place={at} />, hasFiles ? 'shelf' : 'stage');
  return <StepFile key={at} {...{ record, place, above }} step={whole} />;
}
