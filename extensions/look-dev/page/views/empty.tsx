import { DrawnView, Empty, Problems } from '#page/for-pieces.ts';
import { listOf } from '#extensions/look-dev/page/sample/lists.ts';
import { view } from '#extensions/look-dev/page/sample/setup.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const none = (of: number) => listOf({ view: 'grid', types: ['asset'], of }, []);
const TAB = { id: 'assets', name: 'Assets', views: ['grid'], first: 'grid', filtered: false };
const failing = { ...view('grid'), id: 'nobody/knows' };

export default function NothingToShow() {
  return (
    <Topic
      name="When there is nothing to show"
      about="The view says so where its records would be, and the toolbar stays."
    >
      <Example name="No records yet">
        <Empty found={none(0).found} tab={TAB} />
      </Example>
      <Example name="Nothing matches" about="There are some, but the search or the filters leave none.">
        <Empty found={none(12).found} tab={TAB} />
      </Example>
      <Example name="A view that fails" about="Only this view, so people can still choose another one.">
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
        name="A missing extension"
        about="Stands at the top of the page. Its views and file types are gone until somebody installs it."
      >
        <Problems problems={['Extension flags is not installed.']} />
      </Example>
    </Topic>
  );
}
