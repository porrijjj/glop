import { useState } from 'react';
import { Tabs, Viewer } from '#page/for-pieces.ts';
import { Details, Title } from '#extensions/look-dev/page/sample/details.tsx';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { useOpen } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, HERE, Topic } from '#extensions/look-dev/page/topic.tsx';

function Stages() {
  const [above, setAbove] = useState<Element | null>(null);
  const open = useOpen({ file: FILES.boatBuilt });
  return (
    <div className="framed tall-file">
      <Title of="boat" />
      <Tabs
        label="Record tabs"
        look="stages"
        open="build"
        tabs={[
          { id: 'details', name: 'Details', href: HERE },
          { id: 'sketch', name: 'Sketch', href: HERE, tone: { tone: 'green' }, title: 'Done' },
          { id: 'build', name: 'Build', href: HERE, tone: { tone: 'blue' }, title: 'In progress' },
          { id: 'paint', name: 'Paint', tone: { tone: 'plain', weak: true }, title: 'Waiting' },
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
      about="Shown beside a list or in a popup when you open a record. Tabs added by extensions appear after Details, followed by one tab per stage for staged assets."
    >
      <Example
        name="Details"
        about="Stacked sections whose headings stay pinned while you scroll. Empty sections are hidden."
        wide
      >
        <div className="framed">
          <Details of="lantern" />
        </div>
      </Example>
      <Example
        name="Staged asset"
        about="Each stage underline shows its workflow progress: Sketch is done, Build is in progress, and Paint is waiting (dimmed). The file fills the rest, with its action buttons at the right end of the subtab row."
        wide
      >
        <Stages />
      </Example>
    </Topic>
  );
}
