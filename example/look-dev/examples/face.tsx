import { Face } from '#page/pieces/face.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

export const FACES = {
  Iris: { letters: 'IR', color: 'violet', shape: 'circle', userType: 'Person' },
  Theo: { letters: 'TH', color: 'orchid', shape: 'circle', userType: 'Person' },
  'Prop maker': { letters: 'PM', color: 'olive', shape: 'square', userType: 'Agent' },
} as const;

export default [
  {
    name: 'Users',
    about:
      'The picture of a user has two letters of the name on their own color, in a circle for a person and in a rounded square for an agent. It is small beside a name, and larger where it takes the place of a thumbnail.',
    shown: [false, true].map((alone) => (
      <div key={String(alone)} className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {Object.entries(FACES).map(([name, face]) => (
          <Face key={name} face={face} alone={alone} />
        ))}
      </div>
    )),
  },
] satisfies Topic[];
