import { RecordCard, useShown } from '#page/for-pieces.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

function Cards({ of }: { of: readonly string[] }) {
  const shown = useShown()(names);
  return (
    <div className="three-across">
      {of.map((id) => (
        <RecordCard key={id} shown={shown} row={recordOf(id)} />
      ))}
    </div>
  );
}

export default function Types() {
  return (
    <Topic
      name="Cards by type"
      about="Every type uses the same card layout. A leading icon identifies the type, and project settings configure which properties appear."
    >
      <Example
        name="Work"
        about="Epics with a progress bar, tasks, and assets with a segmented stage progress bar."
        wide
      >
        <Cards of={['pier', 'hook', 'lantern']} />
      </Example>
      <Example name="Users" about="People and agents shown alongside their open work." wide>
        <Cards of={['theo', 'maker']} />
      </Example>
      <Example
        name="Validations and tools"
        about="Validation and tool cards defined by extensions for asset stages."
        wide
      >
        <Cards of={['outline', 'turntable']} />
      </Example>
      <Example name="Edge cases" about="Fork badge, wrapped long titles, and assets without a thumbnail." wide>
        <Cards of={['narrow', 'bracket', 'rope']} />
      </Example>
    </Topic>
  );
}
