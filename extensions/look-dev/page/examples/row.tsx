import { useState } from 'react';
import { HeadingRow, ListRow, Status, Time } from '#page/for-pieces.ts';
import { HERE, type Topic } from '#extensions/look-dev/page/topic.tsx';
import { FACES } from './face.tsx';
import { signOf } from './record-name.tsx';

const at = <Time at="2026-03-08T22:50:00Z" />;
const earlier = <Time at="2026-02-27T15:40:00Z" />;

function Tree() {
  const [open, setOpen] = useState(true);
  const { type } = signOf('task');
  return (
    <div>
      <HeadingRow name="To do" depth={0} count={2} open={open} onFold={setOpen}>
        <Status name="To do" />
      </HeadingRow>
      {open && (
        <>
          <ListRow
            name="Place barrels by the market"
            href={HERE}
            open={false}
            depth={1}
            fold={{ open, onFold: setOpen }}
            count={1}
            picture={{ widest: 'icon', type }}
            status={{ name: 'To do' }}
            value={at}
          />
          <ListRow
            name="Place hiding rocks for the octopus"
            href={HERE}
            open={false}
            depth={2}
            fold={null}
            picture={{ widest: 'icon', type }}
            status={{ name: 'To do' }}
            value={earlier}
          />
        </>
      )}
    </div>
  );
}

export default [
  {
    name: 'List rows',
    about:
      'Shown alongside the open record in list view. Click a row to open it; the active sort field appears at the end of the second line.',
    shown: (
      <div className="as-list">
        <ListRow
          name="Place barrels by the market"
          href={HERE}
          open
          depth={0}
          picture={{ widest: 'cover', type: signOf('task').type }}
          status={{ name: 'To do' }}
          value={at}
        />
        <ListRow
          name="Place hiding rocks for the octopus"
          href={HERE}
          open={false}
          depth={0}
          picture={{ widest: 'cover', type: signOf('task').type }}
          status={{ name: 'To do' }}
          value={earlier}
        />
        <ListRow
          name="Harbor lantern, narrow"
          href={HERE}
          open={false}
          depth={0}
          picture={{ widest: 'cover', type: signOf('asset').type }}
          marks={{ fork: 'Forked from Harbor lantern at Build' }}
          status={{ name: 'In review', tone: 'blue', hollow: true }}
          value={at}
        />
        <ListRow
          name="Theo"
          href={HERE}
          open={false}
          depth={0}
          picture={{ widest: 'cover', face: FACES.Theo }}
          status={{ name: 'Working', tone: 'blue' }}
        />
      </div>
    ),
  },
  {
    name: 'Nested list rows',
    about:
      'Plain headings combine the label and expand arrow into one button; record headings place the expand arrow beside the link.',
    shown: (
      <div className="as-list">
        <Tree />
      </div>
    ),
  },
] satisfies Topic[];
