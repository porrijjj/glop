import { RecordCard, useShown } from '#page/for-pieces.ts';
import { listOf } from '#extensions/look-dev/page/sample/lists.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { Whole } from '#extensions/look-dev/page/sample/whole.tsx';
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

const TYPES = ['pier', 'hook', 'lantern', 'theo', 'maker', 'outline', 'turntable'];

export default function Types() {
  return (
    <Topic
      name="Every type of record"
      about="All types share one card and one row. The icon before the name says the type, and the project says what each of them shows."
    >
      <Example name="Work" about="An epic with its progress, a task, and an asset with a piece for each stage." wide>
        <Cards of={['pier', 'hook', 'lantern']} />
      </Example>
      <Example name="Users" about="A person and an agent, with the work they have open." wide>
        <Cards of={['theo', 'maker']} />
      </Example>
      <Example name="Validations and tools" about="What extensions bring for the stages of assets." wide>
        <Cards of={['outline', 'turntable']} />
      </Example>
      <Example name="As rows">
        <div className="as-list">
          <Whole name="Every type" size="low" list={listOf({ view: 'list', types: ['asset'] }, [{ records: TYPES }])} />
        </div>
      </Example>
      <Example name="Special cases" about="A fork, a very long name, and an asset without a picture." wide>
        <Cards of={['narrow', 'bracket', 'rope']} />
      </Example>
    </Topic>
  );
}
