import { Share, Stages } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';
import { STEP } from './status.tsx';

export default [
  {
    name: 'Progress',
    about:
      'Progress bar from 0 to 100%. Hover to see the percentage. Stays blue until 100% complete, then turns green.',
    shown: [0, 0.25, 0.75, 0.996, 1].map((value) => (
      <p key={value}>
        <Share value={value} name="Progress" />
      </p>
    )),
  },
  {
    name: 'Asset stage progress',
    about: 'One segment per stage, colored by workflow progress. Hover over a segment to see its stage and status.',
    shown: (
      <Stages
        stages={STEP.map(({ name, tone = 'plain', weak = false }, i) => ({
          name: `Stage ${i + 1}`,
          says: name,
          tone,
          weak,
        }))}
      />
    ),
  },
] satisfies Topic[];
