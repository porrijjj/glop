import { Lost, Problems, RecordCard, useShown } from '#page/for-pieces.ts';
import { Remark, saidOf } from '#extensions/look-dev/page/sample/comments.tsx';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { listOf } from '#extensions/look-dev/page/sample/lists.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { Whole } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const [earlier] = saidOf(FILES.lantern, [{ who: 'theo', text: 'The glass still touches the ring.' }]);

export default function WhenWrong() {
  const shown = useShown()(names);
  return (
    <Topic name="Record problems" about="Broken records remain visible in place and explain what needs to be fixed.">
      <Example
        name="Unreadable file"
        about="Displays whatever metadata is still available, with the full list of problems at the top of Details."
      >
        <div className="card-alone">
          <RecordCard shown={shown} row={recordOf('gull')} />
        </div>
        <div className="as-list">
          <Whole
            name="One with a problem"
            size="low"
            list={listOf({ view: 'list', types: ['asset'] }, [{ records: ['gull'] }])}
          />
        </div>
        <Problems problems={['Could not read reviews.json.', 'The stage “colour” is not known.']} />
      </Example>
      <Example name="Missing asset" about="Shown when a task references an asset that is not in the project." wide>
        <Lost names={['Pier bollard']} />
      </Example>
      <Example
        name="Changed file"
        about="Comments remain visible after their file is replaced, labeled to show they refer to an earlier file."
      >
        {earlier && <Remark said={earlier} about="Previous file" />}
      </Example>
    </Topic>
  );
}
