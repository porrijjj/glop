/** A part that is open over the page, with all the files it has at one stage. */
import { placeOver, type Link, type LinkInProject } from '#page/data/address.ts';
import { useRecord, type Known } from '#page/data/record.ts';
import { Room } from '#page/pieces/room.tsx';
import { Ahead } from '#page/views/ahead.tsx';
import { Kept } from '#page/views/kept.tsx';
import { useShown } from '#page/views/record.tsx';
import { StepStatus } from '#page/views/step-status.tsx';
import { NoAnswer } from './no-answer.tsx';
import { PopupTitle, useNamed } from './popup-title.tsx';
import { StepHolds } from './step-holds.tsx';

interface Props {
  link: Extract<LinkInProject, { kind: 'part' }>;
  before: Link | undefined;
  title: string;
}

export function PartOver({ link, before, title }: Props) {
  const { name, gone } = useNamed(link);
  const { data } = useRecord(link.record);
  const step = data?.workflow?.steps.find(({ id }) => id === link.step);
  return (
    <>
      <PopupTitle id={title} before={before} beside={step && <StepStatus workflowProgress={step.workflowProgress} />}>
        <span className="text-4 leading-1 font-2 tracking-snug">{name}</span>
      </PopupTitle>
      {!gone && data && step ? (
        <Files known={data} step={step} place={placeOver(link)} />
      ) : (
        <NoAnswer gone={gone && 'part'} isPicture />
      )}
    </>
  );
}

interface FilesProps {
  known: Known;
  step: NonNullable<Known['workflow']>['steps'][number];
  place: string;
}

function Files({ known: { row, workflow, names }, step, place }: FilesProps) {
  const shown = useShown()(names);
  const stage = workflow?.stages.find(({ id }) => id === step.stage);
  return (
    <Room>
      <Kept place={place} />
      {step.note !== undefined && <Ahead note={step.note} />}
      {workflow && stage && <StepHolds record={row} {...{ shown, workflow, stage, step, place }} />}
    </Room>
  );
}
