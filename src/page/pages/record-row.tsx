/** The row of tabs of an open record: Details, the added ones, and the stages of an asset, each with a line of its own. */
import { NOTHING_INSIDE, type Inside } from '#page/data/address.ts';
import type { Known } from '#page/data/record.ts';
import { Tabs } from '#page/pieces/tabs.tsx';
import { calledIn, stageIn, type Shown } from '#page/views/facts.tsx';
import type { Section } from '#page/views/section-code.ts';
import { standIns } from '#page/views/steps.ts';
import { DETAILS } from './record-tabs.ts';

interface Props {
  shown: Shown;
  added: readonly Section[];
  workflow: Known['workflow'];
  /** The ID of the open one. */
  open: string;
  /** Where another one opens. */
  to: (change: Inside) => string;
}

export function RecordRow({ shown, added, workflow, open, to }: Props) {
  const beside = [DETAILS, ...added].map(({ id, name }) => {
    const href = to(Object.assign({}, NOTHING_INSIDE, { in: id }));
    return { id, name, href };
  });
  const { stages = [], steps = [] } = workflow ?? {};
  const its = stages.map((stage) => {
    const { name, says, tone } = stageIn(shown, stage);
    const id = String(stage.id);
    const used = standIns(steps.find((step) => step.stage === stage.id && step.part === undefined));
    const from = [...new Set(used.map(({ record }) => calledIn(shown, record).name))];
    const title = [says].concat(from.map((one) => `From ${one}`)).join(' · ');
    const href = to(Object.assign({}, NOTHING_INSIDE, { step: id }));
    return Object.assign({ id, name, title }, tone && { tone }, stage.started && { href });
  });
  return <Tabs look="stages" label="Record tabs" open={open} tabs={[...beside, ...its]} />;
}
