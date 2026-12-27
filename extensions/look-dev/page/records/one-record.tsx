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
      name="Record layouts"
      about="The same record across inline references, rows, and cards. Larger layouts reveal more metadata while keeping the same order: title, text, preview, status, pills, and compact facts."
    >
      <Example
        name="Name"
        about="Inline record link used in text, properties, and tables. Hover for a preview card, or click to open the record."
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
      <Example name="Table row" about="Displays the record’s properties across aligned table columns." wide>
        <Whole name="One in a table" size="low" list={IN_TABLE} />
      </Example>
      <Example name="Card" about="Full card used in grids, on boards, and as the hover preview for record links.">
        <div className="card-alone">
          <RecordCard shown={shown} row={lantern} />
        </div>
      </Example>
      <Example
        name="Users"
        about="Initials avatar on a user’s assigned color: circular for people, rounded square for agents."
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
