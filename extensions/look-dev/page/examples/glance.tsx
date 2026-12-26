import { Card, RecordName } from '#page/for-pieces.ts';
import { HERE, type Topic } from '#extensions/look-dev/page/topic.tsx';
import { GROUPS } from './pill.tsx';
import { signOf, signOfUser } from './record-name.tsx';

const lantern = signOf('asset');

/** The card of any record named on this page. */
export const drawCard = (name: string) => (
  <Card
    name={name}
    href={HERE}
    sign={name === 'Iris' || name === 'Theo' || name === 'Prop maker' ? signOfUser(name) : lantern}
    about="What this record is about, as its own card says it."
    foot={{
      status: { name: 'In progress', tone: 'blue' },
      pills: [{ name: 'Metal', group: GROUPS.tags }],
      facts: [{ id: 'assignee', name: 'Assignee', value: <a href={HERE}>Theo</a> }],
      at: '2026-03-11T21:00:00Z',
    }}
  />
);

export default [
  {
    name: 'The card beside a name',
    about: 'Point at the name of another record for a moment. The card is only to look at.',
    shown: (
      <p>
        <RecordName name="Harbor lantern" record={{ id: 'Harbor lantern', href: HERE, sign: lantern }} />
      </p>
    ),
  },
] satisfies Topic[];
