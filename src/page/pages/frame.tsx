/** What is under the header once the project is read: the tabs of the page, the open one, and what is open over it. */
import { BehindContext, openIn, useOver, usePlace } from '#page/data/address.ts';
import { useProject } from '#page/data/project.ts';
import { SaysInMiddle } from '#page/pieces/middle.tsx';
import { BesideName } from './beside-name.tsx';
import { ForFiles } from './for-files.tsx';
import { useOldData } from './old-data.ts';
import { PageTabs } from './page-tabs.tsx';
import { Popup } from './popup.tsx';
import { CanStart } from './starting.tsx';
import { TabView } from './tab-view.tsx';

export function Frame({ stopped }: { stopped: { why?: string } | null }) {
  const { id, setup } = useProject();
  useOldData(id, stopped);
  return (
    <ForFiles project={id} setup={setup}>
      <CanStart>
        <BesideName>
          <BehindContext value>
            <Page />
          </BehindContext>
          <Over />
        </BesideName>
      </CanStart>
    </ForFiles>
  );
}

const Over = () => <Popup links={useOver()} />;

function Page() {
  const { setup } = useProject();
  const { page, tab } = openIn(setup, usePlace());
  return (
    <>
      {page && page.tabs.length > 1 ? (
        <PageTabs key={page.id} page={page} open={tab?.id} />
      ) : (
        <div className="flex-none border-b border-line" />
      )}
      <main className="flex min-h-0 flex-1 flex-col">
        {page && tab ? (
          <TabView key={`${page.id}/${tab.id}`} page={page.id} tab={tab} />
        ) : (
          <SaysInMiddle
            says={`Page ${page?.name ?? ''} has no available tabs. Open the warnings button in the header for details.`}
          />
        )}
      </main>
    </>
  );
}
