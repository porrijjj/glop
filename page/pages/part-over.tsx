/** A part that is open over the page, with all the files it has at one stage. */
import { placeOver, type Link } from '#page/data/address.ts';
import { useRecord, type Known } from '#page/data/record.ts';
import { Room } from '#page/pieces/room.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Ahead } from '#page/views/ahead.tsx';
import { Kept } from '#page/views/kept.tsx';
import { useShown } from '#page/views/record.tsx';
import { StepStatus } from '#page/views/step-status.tsx';
import { PopupTitle, useNamed } from './popup-title.tsx';
import { StepHolds } from './step-holds.tsx';

interface Props {
  link: Extract<Link, { kind: 'part' }>;
  before: Link | undefined;
  title: string;
}

export function PartOver({ link, before, title }: Props) {
  const { name, gone } = useNamed(link);
  const { data } = useRecord(link.record);
  const step = data?.asset?.steps.find(({ id }) => id === link.step);
  return (
    <>
      <PopupTitle id={title} before={before} beside={step && <StepStatus workflow={step.workflow} />}>
        <span className="text-4 leading-1 font-2 tracking-snug">{name}</span>
      </PopupTitle>
      {gone ? (
        <Says>This part is no longer available.</Says>
      ) : (
        data && step && <Files known={data} step={step} place={placeOver(link)} />
      )}
    </>
  );
}

interface FilesProps {
  known: Known;
  step: NonNullable<Known['asset']>['steps'][number];
  place: string;
}

function Files({ known: { asset, names }, step, place }: FilesProps) {
  const shown = useShown()(names);
  const stage = asset?.stages.find(({ id }) => id === step.stage);
  return (
    <Room>
      <Kept place={place} />
      {step.note !== undefined && <Ahead note={step.note} />}
      {asset && stage && <StepHolds {...{ shown, asset, stage, step, place }} />}
    </Room>
  );
}
