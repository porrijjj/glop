import { Pairs, Pill, Sheet, Time, Value, WebLink } from '#page/for-pieces.ts';
import { GROUPS } from '#extensions/look-dev/page/sample/looks.ts';
import { Example, Named, Topic } from '#extensions/look-dev/page/topic.tsx';

const YEAR = new Date().getFullYear();

const pills = (group: keyof typeof GROUPS, ...names: readonly string[]) => (
  <Value value={{ kind: 'pills', pills: names.map((name) => ({ id: name, name, group: GROUPS[group] })) }} />
);

const OneOfEach = () => (
  <>
    <Example name="Plain values">
      <Named
        rows={[
          ['Text', <Value key="text" value={{ kind: 'text', text: 'Drawn by hand' }} />],
          ['Number', <Value key="number" value={{ kind: 'number', number: 12_400 }} />],
          ['Share', <Value key="share" value={{ kind: 'share', share: 0.4, name: 'Progress' }} />],
          ['Status', <Value key="status" value={{ kind: 'status', status: { name: 'Done', tone: 'green' } }} />],
          [
            'External link',
            <WebLink key="link" href="https://example.com/pier">
              The pier in winter
            </WebLink>,
          ],
        ]}
      />
    </Example>
    <Example
      name="Dates and times"
      about="Omits the current year to stay compact. Hover to view the full date and time."
    >
      <Named
        rows={[
          ['Date', <Time key="day" at={`${YEAR}-03-12`} />],
          ['Date and time', <Time key="moment" at={`${YEAR}-03-12T20:00:00Z`} />],
          ['Time only (under date heading)', <Time key="clock" at={`${YEAR}-03-12T20:00:00Z`} how="clock" />],
          ['Different year', <Time key="year" at="2024-03-12" />],
        ]}
      />
    </Example>
  </>
);

export default function Values() {
  return (
    <Topic
      name="Property values"
      about="Record metadata renders the same way on cards, in tables, and in Properties. Only choices from a fixed list appear as pills."
    >
      <Example
        name="Pills"
        about="Compact label for a choice from a fixed list, styled with its group’s color and icon. Hover to see the group name."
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
      <Example name="Property grid" about="Multi-column key-value layout used in the Properties section.">
        <Sheet
          facts={[
            { id: 'type', name: 'Asset type', value: pills('type', 'Still prop') },
            { id: 'tags', name: 'Tags', value: pills('tags', 'Metal', 'Handheld') },
            { id: 'due', name: 'Due', value: <Time at={`${YEAR}-03-16`} /> },
            { id: 'copies', name: 'Copies', value: <Value value={{ kind: 'number', number: 24 }} /> },
          ]}
        />
      </Example>
      <Example name="Compact key-value list" about="Stacked label-and-value rows for narrow spaces such as File info.">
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
