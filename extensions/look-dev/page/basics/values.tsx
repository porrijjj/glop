import { nameOf, Pairs, Pill, RecordLink, Sheet, Time, useShown, Value } from '#page/for-pieces.ts';
import { GROUPS } from '#extensions/look-dev/page/sample/looks.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { Example, Named, Topic } from '#extensions/look-dev/page/topic.tsx';

const YEAR = new Date().getFullYear();

const pills = (group: keyof typeof GROUPS, ...all: readonly string[]) => (
  <Value value={{ kind: 'pills', pills: all.map((name) => ({ id: name, name, group: GROUPS[group] })) }} />
);

const linkTo = (name: string, id: string) => ({ id, kind: 'link', name, href: `https://example.com/${id}` }) as const;
const LINKS = {
  kind: 'several',
  all: [linkTo('The pier in winter', 'pier'), linkTo('Harbor map', 'map')],
} as const;
const DATES = {
  kind: 'several',
  all: ['12', '26'].map((day) => ({ id: day, kind: 'time', at: `${YEAR}-03-${day}` }) as const),
} as const;

function Names({ shown }: { shown: ReturnType<ReturnType<typeof useShown>> }) {
  const named = (...ids: readonly string[]) => (
    <Value value={{ kind: 'records', records: ids.map((id) => Object.assign({ id }, nameOf(shown, id))) }} />
  );
  return (
    <>
      <Example
        name="Users and records"
        about="Click a user or record name to open it. Names outside the team appear as plain text."
      >
        <Named
          rows={[
            ['User', named('maker')],
            ['Not on the team', named('Aunt May')],
            ['Record', named('lantern')],
          ]}
        />
      </Example>
      <Example
        name="Several values"
        about="A property that can have several values shows them in the order they were set."
      >
        <Named
          rows={[
            ['Users', named('maker', 'Aunt May')],
            ['Links', <Value key="links" value={LINKS} />],
            ['Dates', <Value key="dates" value={DATES} />],
          ]}
        />
      </Example>
    </>
  );
}

const OneOfEach = () => (
  <>
    <Example name="Plain values">
      <Named
        rows={[
          ['Text', <Value key="text" value={{ kind: 'text', text: 'Drawn by hand' }} />],
          ['Number', <Value key="number" value={{ kind: 'number', number: 12_400 }} />],
          ['Share', <Value key="share" value={{ kind: 'share', share: 0.4, name: 'Share' }} />],
          ['External link', <Value key="link" value={linkTo('The pier in winter', 'pier')} />],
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
  const shown = useShown()(names);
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
      <Names shown={shown} />
      <Example name="Property grid" about="All properties for one task, as shown in its Properties section.">
        <Sheet
          facts={[
            { id: 'epic', name: 'Epic', value: <RecordLink shown={shown} row={recordOf('pier')} /> },
            { id: 'assignee', name: 'Assignee', value: <RecordLink shown={shown} row={recordOf('maker')} /> },
            { id: 'priority', name: 'Priority', value: pills('priority', 'High') },
            { id: 'place', name: 'Location', value: pills('place', 'Pier') },
            { id: 'due', name: 'Due', value: <Time at="2026-03-15" /> },
            { id: 'comments', name: 'Comments', value: <Value value={{ kind: 'number', number: 2 }} /> },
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
