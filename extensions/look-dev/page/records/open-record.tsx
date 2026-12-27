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
  const files = [FILES.lantern, FILES.colors];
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
      name="Record detail"
      about="Uses the same layout beside a list or inside a popup. Details holds all metadata and activity, while staged assets add a tab per stage."
    >
      <Example
        name="Details"
        about="Full-width sections of equal rank with sticky headings. Empty sections are hidden."
        wide
      >
        <Details />
      </Example>
      <Example
        name="Staged asset"
        about="Stage tabs carry an underline colored by workflow progress and dim when empty. The active file fills the viewer space with actions aligned at the right end of the subtab row."
        wide
      >
        <Stages />
      </Example>
    </Topic>
  );
}
