/** In place of a file: what has to be chosen, and why there is no file when that says something new. */
import type { Row } from '#calls/shapes/records.ts';
import { Says } from '#page/pieces/says.tsx';
import type { Shown } from '#page/views/facts.tsx';
import { waitsFor, type Workflow, type Stage, type Step } from '#page/views/steps.ts';
import { Unchosen } from '#page/views/unchosen.tsx';

interface Props {
  shown: Shown;
  record: Row;
  workflow: Workflow;
  stage: Stage;
  step: Step | undefined;
}

function whyNone({ shown, record, workflow, stage, step }: Props) {
  const { empty } = step ?? stage;
  if (step && empty === 'waiting') return waitsFor(shown, workflow, step);
  if (empty === 'in parts') {
    const type = shown.byId.typeOf(record)?.name.toLowerCase();
    const where = type === undefined ? 'here' : `for the whole ${type}`;
    return `No file handed in ${where} yet. View individual parts under Parts.`;
  }
  return empty === 'nothing' ? 'Nothing handed in yet.' : null;
}

export function NoFile(props: Props) {
  const why = whyNone(props);
  return (
    <>
      <Unchosen shown={props.shown} stage={props.stage} />
      {why !== null && <Says alone>{why}</Says>}
    </>
  );
}
