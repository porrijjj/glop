import { DrawnView, Empty, Problems } from '#page/for-pieces.ts';
import { listOf } from '#extensions/look-dev/page/sample/lists.ts';
import { view } from '#extensions/look-dev/page/sample/setup.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const none = (of: number) => listOf({ view: 'grid', types: ['asset'], of }, []);
const TAB = { id: 'assets', name: 'Assets', views: ['grid'], first: 'grid', filtered: false };
const failing = { ...view('grid'), id: 'nobody/knows' };

export default function NothingToShow() {
  return (
    <Topic name="Empty and error views" about="Keeps the toolbar accessible while explaining why no records are shown.">
      <Example name="No records yet">
        <Empty found={none(0).found} tab={TAB} />
      </Example>
      <Example name="No matches" about="Shown when records exist but none match the current search or filters.">
        <Empty found={none(12).found} tab={TAB} />
      </Example>
      <Example
        name="View error"
        about="Isolates rendering errors to the failing view so users can switch to another view."
      >
        <DrawnView
          view={failing}
          list={none(1)}
          place="look-dev/failing"
          keeps="look-dev/failing"
          name="Assets"
          open={undefined}
          options={{}}
          width={600}
        />
      </Example>
      <Example
        name="Missing extension"
        about="Top-of-page banner warning that an extension’s views and file types are unavailable until it is installed."
      >
        <Problems problems={['Extension flags is not installed.']} />
      </Example>
    </Topic>
  );
}
