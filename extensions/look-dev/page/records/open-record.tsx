import { useState } from 'react';
import {
  Files,
  InSectionContext,
  Markdown,
  Properties,
  Section,
  show,
  Status,
  Tabs,
  Timeline,
  TypeIcon,
  useShown,
  Viewer,
} from '#page/for-pieces.ts';
import { LANTERN_LOG } from '#extensions/look-dev/page/sample/events.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { signOf } from '#extensions/look-dev/page/sample/looks.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { useOpen } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, HERE, Topic } from '#extensions/look-dev/page/topic.tsx';

const lantern = recordOf('lantern');
const known = show.gives.parse({ version: '1', row: lantern, sections: [], problems: [], names });
const DESCRIPTION = `Brass and iron pier lantern carried by the player at dusk. Glass sits inside four cage ribs.

It has to read from the far end of the pier, and still hold up in the player’s hand.`;

const Title = () => (
  <h3 className="open-title">
    <TypeIcon {...signOf('asset')} title />
    Harbor lantern
  </h3>
);

function Details() {
  const shown = useShown()(names);
  const files = [FILES.lantern, FILES.lanternColors];
  return (
    <div className="framed details-room">
      <Title />
      <div className="details-scroll">
        <Section title="Description" first>
          <Markdown text={DESCRIPTION} />
          <div className="under">
            <Files files={files} />
          </div>
        </Section>
        <Section title="Properties" first={false}>
          <Properties {...{ shown, known, files }} record={lantern} toOrigin={() => HERE} />
        </Section>
        <Section title="Activity" first={false} beside={<Status name="Needs changes" tone="red" size="title" />}>
          <InSectionContext value>
            <Timeline list={LANTERN_LOG} place="look-dev/details" ofOne />
          </InSectionContext>
        </Section>
      </div>
    </div>
  );
}

function Stages() {
  const [above, setAbove] = useState<Element | null>(null);
  const open = useOpen({ file: FILES.lantern });
  return (
    <div className="framed tall-file">
      <Title />
      <Tabs
        label="Details and stages"
        look="stages"
        open="sketch"
        tabs={[
          { id: 'details', name: 'Details', href: HERE },
          { id: 'sketch', name: 'Sketch', href: HERE, tone: { tone: 'green' }, title: 'Done' },
          { id: 'build', name: 'Build', href: HERE, tone: { tone: 'green' }, title: 'Done' },
          { id: 'paint', name: 'Paint', href: HERE, tone: { tone: 'red' }, title: 'Needs changes' },
          { id: 'rehearse', name: 'Rehearse', tone: { weak: true }, title: 'Waiting' },
        ]}
      />
      <Tabs
        label="In this stage"
        open="main"
        tabs={[
          { id: 'main', name: 'Main', href: HERE },
          { id: 'validations', name: 'Validations', href: HERE },
        ]}
        end={<span ref={setAbove} className="contents" />}
      />
      <Viewer {...open} above={above} corner />
    </div>
  );
}

export default function OpenRecord() {
  return (
    <Topic
      name="One open record"
      about="The same beside a list and over the page. Everything known about a record is in Details, and an asset has a tab for each of its stages too."
    >
      <Example
        name="Details"
        about="Sections of the same rank, from edge to edge. The name of a section stays in sight while you scroll in it. One with nothing in it isn’t there."
        wide
      >
        <Details />
      </Example>
      <Example
        name="An asset with stages"
        about="The line under a stage has the color of its workflow progress. A stage with nothing to see is dimmed. Its file fills the room, with its buttons at the end of the second row."
        wide
      >
        <Stages />
      </Example>
    </Topic>
  );
}
