/** What one stage of a record holds: what was made for the whole of it, what was found, or its parts. */
import type { ReactNode } from 'react';
import type { Row } from '#calls/shapes/records.ts';
import { Room } from '#page/pieces/room.tsx';
import type { Shown } from '#page/views/facts.tsx';
import { Found } from '#page/views/found.tsx';
import { Kept } from '#page/views/kept.tsx';
import { PartsShelf } from '#page/views/parts-shelf.tsx';
import type { Workflow, Stage, stepsAt } from '#page/views/steps.ts';
import { StepFile } from './step-file.tsx';
import { StepHolds } from './step-holds.tsx';

export interface Holds extends ReturnType<typeof stepsAt> {
  shown: Shown;
  workflow: Workflow;
  stage: Stage;
  record: Row;
  /** Where the page remembers what somebody did in it. */
  place: string;
  /** Where the buttons of a file go. */
  above: Element | null;
}

interface InRoomProps {
  kind: 'stage' | 'shelf';
  place: string;
  children: ReactNode;
}

const InRoom = ({ kind, place, children }: InRoomProps) => (
  <Room kind={kind}>
    <Kept place={place} />
    {children}
  </Room>
);

export function Main({ shown, workflow, stage, whole, record, place, above }: Holds) {
  const hasFiles = stage.empty === undefined;
  if (stage.several !== true && hasFiles && whole)
    return <StepFile record={record.id} {...{ place, above }} step={whole} />;
  return (
    <InRoom kind={hasFiles ? 'shelf' : 'stage'} place={place}>
      <StepHolds {...{ shown, record, workflow, stage, place }} step={whole} />
    </InRoom>
  );
}

export const Validations = ({ shown, workflow, stage, whole, parts, place }: Holds) => (
  <InRoom kind="stage" place={place}>
    <Found {...{ shown, workflow, stage, whole, parts, place }} />
  </InRoom>
);

export const Parts = ({ stage, parts, record, place }: Holds) => (
  <InRoom kind="shelf" place={place}>
    <PartsShelf record={record.id} {...{ parts, place }} several={stage.several === true} />
  </InRoom>
);
