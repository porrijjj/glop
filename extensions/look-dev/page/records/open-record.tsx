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
        label="Details and stages"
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
      about="What you see when you open a record, the same beside a list and in a popup. An asset with stages has a tab for each of them after Details."
    >
      <Example
        name="Details"
        about="One section below the other, and each heading stays at the top while you scroll through it. A section with nothing in it isn’t there."
        wide
      >
        <div className="framed">
          <Details of="lantern" />
        </div>
      </Example>
      <Example
        name="Staged asset"
        about="The line below each stage has the color of its progress: Sketch is done, Build is in progress, and Paint is waiting, so its name is dimmed. The file fills the rest, with its buttons at the right end of the tabs."
        wide
      >
        <Stages />
      </Example>
    </Topic>
  );
}
