import { Share, Stages } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';
import { recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { propertyOf, WORKFLOW } from '#extensions/look-dev/page/sample/setup.ts';

/** How far a record with stages is. */
function ByStage({ of }: { of: string }) {
  const stages = (recordOf(of).stages ?? []).map((stage) => {
    const {
      name: says = '',
      tone = 'plain',
      weak = false,
    } = WORKFLOW.find((one) => one.id === stage.workflowProgress) ?? {};
    const name = propertyOf('stage')?.choices?.find((one) => String(one.id) === String(stage.id))?.name ?? '';
    return { name, says, tone, weak };
  });
  return <Stages stages={stages} />;
}

export default {
  name: 'Progress',
  about: 'Shows how much is done.',
  examples: [
    { name: 'A quarter done', shows: <Share value={0.25} name="Progress" /> },
    { name: 'Nearly done', shows: <Share value={0.9} name="Progress" /> },
    { name: 'All done', shows: <Share value={1} name="Progress" /> },
    { name: 'By stage', size: 'card', shows: <ByStage of="lantern" /> },
  ],
  rules: [
    'Blue until everything is done, then green.',
    'Work with stages has one piece per stage, in the color of its workflow progress.',
    'Pointing at it shows the percentage or stage name.',
    'Always a thin bar. To show that something is loading, use a ring or gray shapes.',
  ],
} satisfies Part;
