import { useState } from 'react';
import { HeadingRow, ListRow } from '#page/pieces/row.tsx';
import { Status } from '#page/pieces/status.tsx';
import { Time } from '#page/pieces/time.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';
import { FACES } from './face.tsx';
import { signOf } from './record-name.tsx';

const at = <Time at="2026-03-08T22:50:00Z" />;
const earlier = <Time at="2026-02-27T15:40:00Z" />;
const HREF = '#records';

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
            href={HREF}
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
            href={HREF}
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
      'Used beside the open record in a list. A click anywhere on one opens its record, and what the list is sorted by ends its second line. The open one is darker.',
    shown: (
      <div className="max-w-list">
        <ListRow
          name="Place barrels by the market"
          href={HREF}
          open
          depth={0}
          picture={{ widest: 'cover', type: signOf('task').type }}
          status={{ name: 'To do' }}
          value={at}
        />
        <ListRow
          name="Place hiding rocks for the octopus"
          href={HREF}
          open={false}
          depth={0}
          picture={{ widest: 'cover', type: signOf('task').type }}
          status={{ name: 'To do' }}
          value={earlier}
        />
        <ListRow
          name="Harbor lantern, narrow"
          href={HREF}
          open={false}
          depth={0}
          picture={{ widest: 'cover', type: signOf('asset').type }}
          marks={{ fork: 'Forked from Harbor lantern at Build' }}
          status={{ name: 'In review', tone: 'blue', hollow: true }}
          value={at}
        />
        <ListRow
          name="Theo"
          href={HREF}
          open={false}
          depth={0}
          picture={{ widest: 'cover', face: FACES.Theo }}
          status={{ name: 'Working', tone: 'blue' }}
        />
      </div>
    ),
  },
  {
    name: 'List rows under each other',
    about: 'A heading that is no record is one button with its arrow. A record has its arrow beside it.',
    shown: (
      <div className="max-w-list">
        <Tree />
      </div>
    ),
  },
] satisfies Topic[];
