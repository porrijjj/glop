import { WarningsButton } from '#page/for-pieces.ts';
import { ASSETS } from '#extensions/look-dev/page/sample/tabs.ts';
import { type Has, Tab } from '#extensions/look-dev/page/sample/whole.tsx';
import { Captioned, Example, Open, Topic } from '#extensions/look-dev/page/topic.tsx';

const NONE: Has = { ...ASSETS, records: [] };
const NO_MATCH: Has = { ...ASSETS, filters: { stage: ['sketch'], tags: ['metal'] } };
const FAILS: Has = { ...ASSETS, view: 'map' };
const VIEWS = ['list', 'grid', 'table', 'board'];

/** Word for word what `wanted.ts` and `setting-problems.ts` of the backend say. An extension can't import from there. */
const WARNINGS = [
  'Extension flags isn’t installed, and this project doesn’t include a download link for it. Ask whoever added it where to get it.',
  'glopper/pages.json: Tab Banners references property fabric, which is not available for these records',
];

export default function NothingToShow() {
  return (
    <Topic
      name="Empty and error views"
      about="The toolbar stays visible so you can adjust your search or filters, with a short message explaining why no records appear."
    >
      <Example name="No records yet" about="The project has no records for this tab." wide>
        <Tab name="No records yet" start={NONE} views={VIEWS} />
      </Example>
      <Example
        name="No matches"
        about="Records exist, but none match the current search and filters. Click the reset button beside Filter to clear them."
        wide
      >
        <Tab name="No matches" start={NO_MATCH} views={VIEWS} />
      </Example>
      <Example
        name="View error"
        about="An extension view could not be displayed. Only that view is affected, so you can switch to another."
        wide
      >
        <Tab name="View error" start={FAILS} views={['grid', 'map']} />
      </Example>
      <Example
        name="Missing extension"
        about="Opens from the warnings button beside the page name and explains what to do. Until the extension is installed, its views and file types are unavailable."
      >
        <Captioned
          of={[
            ['Warnings button', <WarningsButton key="button" warnings={WARNINGS} />],
            [
              'Open',
              <Open key="open">
                <WarningsButton warnings={WARNINGS} />
              </Open>,
            ],
          ]}
        />
      </Example>
    </Topic>
  );
}
