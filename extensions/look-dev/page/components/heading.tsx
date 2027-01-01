import { useState, type ComponentProps } from 'react';
import { ColumnHeading, GroupHeading, Pill, Section, Status, WebLink } from '#page/for-pieces.ts';
import { HERE, type Part } from '#extensions/look-dev/page/part.tsx';
import { GROUPS, typeSign } from '#extensions/look-dev/page/sample/looks.ts';
import { recordOf } from '#extensions/look-dev/page/sample/records.ts';

function Group(props: Pick<ComponentProps<typeof GroupHeading>, 'name' | 'children' | 'record' | 'count'>) {
  const [open, setOpen] = useState(true);
  return <GroupHeading {...props} first open={open} onFold={setOpen} />;
}

const EPIC = { href: HERE, sign: typeSign(recordOf('pier').type) };

export default {
  name: 'Heading',
  about: 'Names a group or a section.',
  examples: [
    {
      name: 'Status',
      shows: (
        <Group name="In progress" count={4}>
          <Status name="In progress" tone="blue" size="around" />
        </Group>
      ),
    },
    {
      name: 'Pill',
      shows: (
        <Group name="Pier" count={3}>
          <Pill name="Pier" group={GROUPS.place} />
        </Group>
      ),
    },
    { name: 'Record', shows: <Group name="Light the whole pier" count={3} record={EPIC} /> },
    {
      name: 'On a board',
      shows: (
        <div className="beside-groups">
          <ColumnHeading name="To do" count={2}>
            <Status name="To do" tone="plain" size="around" />
          </ColumnHeading>
        </div>
      ),
    },
    {
      name: 'Section',
      size: 'half',
      shows: (
        <div className="framed">
          <Section title="Bakers" under={<WebLink href={HERE}>example.com/bakers</WebLink>} first>
            Extensions for small games.
          </Section>
        </div>
      ),
    },
  ],
  rules: [
    'Displays the value in its own style, such as a status with its dot.',
    'The arrow expands or collapses what is under it; a record name opens the record.',
    'A section heading stays pinned at the top while you scroll through it.',
    'An empty section is hidden.',
  ],
} satisfies Part;
