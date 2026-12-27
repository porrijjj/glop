import { Lost, Problems, RecordCard, useShown } from '#page/for-pieces.ts';
import { Remark, saidOf } from '#extensions/look-dev/page/sample/comments.tsx';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { Captioned, Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const [earlier] = saidOf(FILES.lantern, [{ who: 'theo', text: 'The glass still touches the ring.' }]);

export default function WhenWrong() {
  const shown = useShown()(names);
  return (
    <Topic name="Record problems" about="Records with problems remain visible and explain what needs to be fixed.">
      <Example
        name="Unreadable file"
        about="Shows whatever could still be read. The card displays a warning badge and the first problem, while Details lists all of them at the top."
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
        about="Shown in place of a card when a task references an asset missing from the project."
        wide
      >
        <Lost names={['Pier bollard']} />
      </Example>
      <Example
        name="Comment on previous file"
        about="Comments remain after a file is replaced, labeled “Previous file” below the text."
      >
        {earlier && <Remark said={earlier} about="Previous file" />}
      </Example>
    </Topic>
  );
}
