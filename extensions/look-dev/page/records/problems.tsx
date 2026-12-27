import { Lost, Problems, RecordCard, useShown } from '#page/for-pieces.ts';
import { Remark, saidOf } from '#extensions/look-dev/page/sample/comments.tsx';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { Captioned, Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const [earlier] = saidOf(FILES.lantern, [{ who: 'theo', text: 'The glass still touches the ring.' }]);

export default function WhenWrong() {
  const shown = useShown()(names);
  return (
    <Topic name="Record problems" about="A record with a problem stays where it is and says what has to be fixed.">
      <Example
        name="Unreadable file"
        about="What could still be read is there. The card has a red badge and says the first problem, and Details starts with all of them."
        wide
      >
        <Captioned
          of={[
            [
              'Card',
              <div key="card" className="card-alone">
                <RecordCard shown={shown} row={recordOf('gull')} />
              </div>,
            ],
            [
              'Top of Details',
              <Problems key="all" problems={['Could not read reviews.json.', 'The stage “colour” is not known.']} />,
            ],
          ]}
        />
      </Example>
      <Example
        name="Missing asset"
        about="In place of the card, when a task names an asset that isn’t in the project."
        wide
      >
        <Lost names={['Pier bollard']} />
      </Example>
      <Example
        name="Comment on an earlier file"
        about="A comment stays when its file is replaced. Below the text it then says Previous file."
      >
        {earlier && <Remark said={earlier} about="Previous file" />}
      </Example>
    </Topic>
  );
}
