import { Notices } from '#page/for-pieces.ts';
import { ASSETS } from '#extensions/look-dev/page/sample/tabs.ts';
import { type Has, Tab } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const NONE: Has = { ...ASSETS, records: [] };
const NO_MATCH: Has = { ...ASSETS, filters: { stage: ['sketch'], tags: ['metal'] } };
const FAILS: Has = { ...ASSETS, view: 'map' };
const VIEWS = ['list', 'grid', 'table', 'board'];

export default function NothingToShow() {
  return (
    <Topic
      name="Empty and error views"
      about="The toolbar stays, so you can change what you asked for, and a sentence says why there are no records."
    >
      <Example name="No records yet" about="The project has no records for this tab." wide>
        <Tab name="No records yet" start={NONE} views={VIEWS} />
      </Example>
      <Example
        name="No matches"
        about="There are records, but none that fit the search and filters. The arrow beside Filter brings them back."
        wide
      >
        <Tab name="No matches" start={NO_MATCH} views={VIEWS} />
      </Example>
      <Example
        name="View error"
        about="The view of an extension failed. Only that view is gone, so you can switch to another one."
        wide
      >
        <Tab name="View error" start={FAILS} views={['grid', 'map']} />
      </Example>
      <Example
        name="Missing extension"
        about="A line at the top of the page, which opens to say what to do. Until then, the views and file types of that extension are missing."
        wide
      >
        <div className="framed top-of-page">
          <Notices
            notices={[
              'Extension flags is not installed. No download URL is recorded in this project. Ask for its folder or URL and run glopper install with it.',
            ]}
          />
        </div>
      </Example>
    </Topic>
  );
}
