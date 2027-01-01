import { useState } from 'react';
import { Tabs, Viewer } from '#page/for-pieces.ts';
import { HERE, type Part } from '#extensions/look-dev/page/part.tsx';
import { Details, Title } from '#extensions/look-dev/page/sample/details.tsx';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { useOpen } from '#extensions/look-dev/page/sample/viewing.tsx';

const STAGES = [
  { id: 'details', name: 'Details', href: HERE },
  { id: 'sketch', name: 'Sketch', href: HERE, tone: { tone: 'green' }, title: 'Done' },
  { id: 'build', name: 'Build', href: HERE, tone: { tone: 'blue' }, title: 'In progress' },
  { id: 'paint', name: 'Paint', tone: { tone: 'plain', weak: true }, title: 'Waiting' },
] as const;

/** The buttons of a file that fills a stage stand in the row above it. */
function InStage() {
  const [above, setAbove] = useState<Element | null>(null);
  const open = useOpen({ file: FILES.boatBuilt });
  return (
    <div className="framed tall-file">
      <Title of="boat" />
      <Tabs label="Record tabs" look="stages" open="build" tabs={STAGES} />
      <Tabs
        label="In this stage"
        open="main"
        tabs={[
          { id: 'main', name: 'Main', href: HERE },
          { id: 'validations', name: 'Validations', href: HERE },
        ]}
        end={<span ref={setAbove} className="passes-on" />}
      />
      <Viewer {...open} above={above} corner />
    </div>
  );
}

export default {
  name: 'Details',
  about: 'Everything about one record, in sections.',
  examples: [
    {
      name: 'Details',
      size: 'wide',
      shows: (
        <div className="framed">
          <Details of="lantern" />
        </div>
      ),
    },
    { name: 'Asset with stages', size: 'wide', shows: <InStage /> },
  ],
  rules: [
    'Sections always appear in this order: Problems, Description, records that belong to it, Properties, Activity.',
    'Small facts belong in Properties and nowhere else.',
    'A fact sits right beside its label, never at the far edge.',
    'Content that needs more room than a section gets its own tab.',
  ],
} satisfies Part;
