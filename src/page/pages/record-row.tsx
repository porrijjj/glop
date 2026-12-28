/** The row of tabs of an open record: Details, the added ones, and the stages of an asset, each with a line of its own. */
import { NOTHING_INSIDE, type Inside } from '#page/data/address.ts';
import type { Known } from '#page/data/record.ts';
import { Tabs } from '#page/pieces/tabs.tsx';
import { stageIn, type Shown } from '#page/views/facts.tsx';
import type { Section } from '#page/views/section-code.ts';
import { DETAILS } from './record-tabs.ts';

interface Props {
  shown: Shown;
  added: readonly Section[];
  stages: NonNullable<Known['workflow']>['stages'];
  /** The ID of the open one. */
  open: string;
  /** Where another one opens. */
  to: (change: Inside) => string;
}

export function RecordRow({ shown, added, stages, open, to }: Props) {
  const beside = [DETAILS, ...added].map(({ id, name }) => {
    const href = to(Object.assign({}, NOTHING_INSIDE, { in: id }));
    return { id, name, href };
  });
  const its = stages.map((stage) => {
    const { name, says, tone } = stageIn(shown, stage);
    const id = String(stage.id);
    const href = to(Object.assign({}, NOTHING_INSIDE, { step: id }));
    return { id, name, title: says, ...(tone && { tone }), ...(stage.started && { href }) };
  });
  return <Tabs look="stages" label="Record tabs" open={open} tabs={[...beside, ...its]} />;
}
