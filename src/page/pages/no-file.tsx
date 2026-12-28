/** In place of a file: what has to be chosen, and why there is no file when that says something new. */
import { Says } from '#page/pieces/says.tsx';
import type { Shown } from '#page/views/facts.tsx';
import { waitsFor, type Asset, type Stage, type Step } from '#page/views/steps.ts';
import { Unchosen } from '#page/views/unchosen.tsx';

interface Props {
  shown: Shown;
  asset: Asset;
  stage: Stage;
  step: Step | undefined;
}

function whyNone({ shown, asset, stage, step }: Props) {
  const { empty } = step ?? stage;
  if (step && empty === 'waiting') return waitsFor(shown, asset, step);
  if (empty === 'in parts') return 'No file handed in for the whole asset yet. View individual parts under Parts.';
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
