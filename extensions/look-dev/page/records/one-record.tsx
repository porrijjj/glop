import { Face, RecordCard, RecordLink, useShown } from '#page/for-pieces.ts';
import { listOf } from '#extensions/look-dev/page/sample/lists.ts';
import { FACES } from '#extensions/look-dev/page/sample/looks.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { Whole } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const lantern = recordOf('lantern');
const ONLY = [{ records: ['lantern'] }];
const IN_LIST = listOf({ view: 'list', types: ['asset'] }, ONLY);
const COLUMNS = ['status', 'stage', 'asset-type', 'tags', 'comments', 'at'];
const IN_TABLE = listOf({ view: 'table', types: ['asset'], columns: COLUMNS }, ONLY);

const Alone = () => (
  <div className="names">
    {Object.entries(FACES).map(([id, face]) => (
      <Face key={id} face={face} alone />
    ))}
  </div>
);

export default function OneRecord() {
  const shown = useShown()(names);
  return (
    <Topic
      name="One record, every size"
      about="The same asset wherever it stands. The more room there is, the more it says, always in the same order: name, words, picture, status, pills, and small facts."
    >
      <Example
        name="Name"
        about="In a text, a property, or a table. Point at it for its card, and click to open the record."
      >
        <p>
          <RecordLink shown={shown} row={lantern} />
        </p>
      </Example>
      <Example name="List row">
        <div className="as-list">
          <Whole name="One in a list" size="low" list={IN_LIST} />
        </div>
      </Example>
      <Example name="Table row" about="The same facts as columns." wide>
        <Whole name="One in a table" size="low" list={IN_TABLE} />
      </Example>
      <Example name="Card" about="Also what shows when you point at a name.">
        <div className="card-alone">
          <RecordCard shown={shown} row={lantern} />
        </div>
      </Example>
      <Example
        name="Users"
        about="Two letters on a color of their own: a circle for a person, a rounded square for an agent."
      >
        <div className="names">
          {(['iris', 'theo', 'maker'] as const).map((id) => (
            <RecordLink key={id} shown={shown} row={recordOf(id)} />
          ))}
        </div>
        <Alone />
      </Example>
    </Topic>
  );
}
