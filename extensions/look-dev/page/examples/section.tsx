import { Section, Status } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'Details sections',
    about: 'Full-width sections of equal hierarchy with sticky titles.',
    shown: (
      <div className="scroll-try">
        <Section title="Description" first>
          <p>Brass and iron pier lantern carried by the player at dusk. Glass sits inside four cage ribs.</p>
        </Section>
        <Section title="Activity" first={false} beside={<Status name="In progress" tone="blue" size="title" />}>
          <div className="stack loose">
            {['Moved to In progress', 'Handed in for review', 'Commented on the front', 'Created'].map((says) => (
              <p key={says}>{says}</p>
            ))}
          </div>
        </Section>
      </div>
    ),
  },
] satisfies Topic[];
