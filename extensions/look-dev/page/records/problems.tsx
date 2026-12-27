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
    <Topic
      name="When something is wrong"
      about="A record always stays where people look for it, and says what somebody has to correct."
    >
      <Example
        name="A file that can’t be read"
        about="The record shows what is still known. Its Details start with the whole list."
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
      <Example name="A missing asset" about="A task names one that the project doesn’t have." wide>
        <Lost names={['Pier bollard']} />
      </Example>
      <Example
        name="A file that changed"
        about="A comment stays when its file is replaced, and says that it was about an earlier one."
      >
        {earlier && <Remark said={earlier} about="Previous file" />}
      </Example>
    </Topic>
  );
}
