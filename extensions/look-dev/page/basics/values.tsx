import { Pairs, Pill, Sheet, Time, Value, WebLink } from '#page/for-pieces.ts';
import { GROUPS } from '#extensions/look-dev/page/sample/looks.ts';
import { Example, Named, Topic } from '#extensions/look-dev/page/topic.tsx';

const YEAR = new Date().getFullYear();

const pills = (group: keyof typeof GROUPS, ...names: readonly string[]) => (
  <Value value={{ kind: 'pills', pills: names.map((name) => ({ id: name, name, group: GROUPS[group] })) }} />
);

const OneOfEach = () => (
  <>
    <Example name="Everything else">
      <Named
        rows={[
          ['Text', <Value key="text" value={{ kind: 'text', text: 'Drawn by hand' }} />],
          ['Number', <Value key="number" value={{ kind: 'number', number: 12_400 }} />],
          ['Share', <Value key="share" value={{ kind: 'share', share: 0.4, name: 'Progress' }} />],
          ['Status', <Value key="status" value={{ kind: 'status', status: { name: 'Done', tone: 'green' } }} />],
          [
            'Link to another website',
            <WebLink key="link" href="https://example.com/pier">
              The pier in winter
            </WebLink>,
          ],
        ]}
      />
    </Example>
    <Example name="Dates and times" about="Shows the year only when it isn’t this one. Point at one for all of it.">
      <Named
        rows={[
          ['Date', <Time key="day" at={`${YEAR}-03-12`} />],
          ['Date and time', <Time key="moment" at={`${YEAR}-03-12T20:00:00Z`} />],
          [
            'Only the time, under the heading of a day',
            <Time key="clock" at={`${YEAR}-03-12T20:00:00Z`} how="clock" />,
          ],
          ['Another year', <Time key="year" at="2024-03-12" />],
        ]}
      />
    </Example>
  </>
);

export default function Values() {
  return (
    <Topic
      name="Values"
      about="What is known about something looks the same on cards, in tables, and in Properties. Only a value from a fixed list is a pill."
    >
      <Example
        name="Pills"
        about="A short label from a fixed list. Its group gives the color and icon. Point at one to see the group."
      >
        <div className="side-by-side wraps">
          <Pill name="Still prop" group={GROUPS.type} />
          <Pill name="Build" group={GROUPS.stage} />
          <Pill name="High" group={GROUPS.priority} />
          <Pill name="Pier" group={GROUPS.place} />
          <Pill name="Metal" group={GROUPS.tags} />
        </div>
      </Example>
      <OneOfEach />
      <Example name="Several with their names" about="In columns, as in Properties.">
        <Sheet
          facts={[
            { id: 'type', name: 'Asset type', value: pills('type', 'Still prop') },
            { id: 'tags', name: 'Tags', value: pills('tags', 'Metal', 'Handheld') },
            { id: 'due', name: 'Due', value: <Time at={`${YEAR}-03-16`} /> },
            { id: 'copies', name: 'Copies', value: <Value value={{ kind: 'number', number: 24 }} /> },
          ]}
        />
      </Example>
      <Example name="In little room" about="One under another, as in File info.">
        <Pairs
          facts={[
            { id: 'size', name: 'Size', value: '1.2 MB' },
            {
              id: 'note',
              name: 'Note',
              value: 'Drawn from the sketch of the north pier, before the storm took the cap.',
            },
          ]}
        />
      </Example>
    </Topic>
  );
}
