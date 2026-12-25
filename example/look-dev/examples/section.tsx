import { Section } from '#page/pieces/section.tsx';
import { Status } from '#page/pieces/status.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

export default [
  {
    name: 'Sections of Details',
    about: 'All of the same rank, with a line from edge to edge between them. The title stays while you are in one.',
    shown: (
      <div className="scroll-try">
        <Section title="Description" first>
          <p>Brass and iron pier lantern carried by the player at dusk. Glass sits inside four cage ribs.</p>
        </Section>
        <Section title="Activity" first={false} beside={<Status name="In progress" tone="blue" size="title" />}>
          <div className="grid gap-4">
            {['Moved to In progress', 'Handed in for review', 'Commented on the front', 'Created'].map((says) => (
              <p key={says}>{says}</p>
            ))}
          </div>
        </Section>
      </div>
    ),
  },
] satisfies Topic[];
