/** In place of a file: the tag to choose, and why there is no file when that says something new. */
import { Says } from '#page/pieces/says.tsx';
import type { Shown } from '#page/views/facts.tsx';
import { madeFor, waitsFor, type Asset, type Stage, type Step } from '#page/views/steps.ts';
import { Unchosen } from '#page/views/unchosen.tsx';

interface Props {
  shown: Shown;
  asset: Asset;
  stage: Stage;
  step: Step | undefined;
}

function whyNone({ shown, asset, stage, step }: Props) {
  if (step && step.waiting.length > 0) return waitsFor(shown, asset, step);
  const isInParts = asset.steps.some(
    (one) => one.part !== undefined && one.stage === stage.id && madeFor(one).length > 0,
  );
  if (step?.part === undefined && isInParts)
    return 'No file handed in for the whole asset yet. Individual parts are under Parts.';
  return stage.unchosen ? null : 'Nothing handed in yet.';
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
