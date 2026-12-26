import { Face } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export const FACES = {
  Iris: { letters: 'IR', color: 'violet', shape: 'circle', userType: 'Person' },
  Theo: { letters: 'TH', color: 'orchid', shape: 'circle', userType: 'Person' },
  'Prop maker': { letters: 'PM', color: 'olive', shape: 'square', userType: 'Agent' },
} as const;

export default [
  {
    name: 'Users',
    about:
      'Two initials on the user’s color: a circle for a person and a rounded square for an agent. Shown small beside a name and larger in place of a thumbnail.',
    shown: [false, true].map((alone) => (
      <div key={String(alone)} className="names">
        {Object.entries(FACES).map(([name, face]) => (
          <Face key={name} face={face} alone={alone} />
        ))}
      </div>
    )),
  },
] satisfies Topic[];
