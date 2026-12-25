import { Share, Stages } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';
import { STEP } from './status.tsx';

export default [
  {
    name: 'Progress',
    about:
      'A number from 0 to 100%, shown as a bar. Point at it to see the percentage. It is blue until everything is done and then green, also when the percentage only rounds to 100.',
    shown: [0, 0.25, 0.75, 0.996, 1].map((value) => (
      <p key={value}>
        <Share value={value} name="Progress" />
      </p>
    )),
  },
  {
    name: 'Progress of an asset',
    about: 'One piece for each stage, in the color of its workflow progress. Point at one to see which stage it is.',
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
