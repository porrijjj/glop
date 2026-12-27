import { RecordCard, RecordLink, useShown } from '#page/for-pieces.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { type Has, Whole } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const lantern = recordOf('lantern');
const ONLY = { types: ['asset'], records: ['lantern'] } as const;
const IN_LIST: Has = { ...ONLY, view: 'list' };
const IN_TABLE: Has = { ...ONLY, view: 'table', columns: ['status', 'stage', 'asset-type', 'tags', 'at'] };

export default function OneRecord() {
  const shown = useShown()(names);
  return (
    <Topic
      name="Record layouts"
      about="The same record in each size. The larger it is, the more it says, always in this order: title, text, picture, status, pills, and small facts."
    >
      <Example
        name="Name"
        about="In a text, in properties, and in tables. Hover for its card, or click to open the record."
      >
        <p>
          <RecordLink shown={shown} row={lantern} />
        </p>
      </Example>
      <Example name="List row" about="Picture, name, and status. The date is there because the list is sorted by it.">
        <div className="as-list">
          <Whole name="List row" start={IN_LIST} />
        </div>
      </Example>
      <Example name="Table row" about="One property in each column." wide>
        <Whole name="Table row" start={IN_TABLE} />
      </Example>
      <Example name="Card" about="In grids, on boards, and when you hover over a name.">
        <div className="card-alone">
          <RecordCard shown={shown} row={lantern} />
        </div>
      </Example>
    </Topic>
  );
}
