/** The frame around every page: which page and which tab, and whether that may be old. */
import { BehindContext, openIn, useOver, usePlace } from '#page/data/address.ts';
import { useProject } from '#page/data/project.ts';
import { SaysInMiddle } from '#page/pieces/middle.tsx';
import { BesideName } from './beside-name.tsx';
import { Header } from './header.tsx';
import { useHome } from './home.ts';
import { useOldData } from './old-data.ts';
import { PageTabs } from './page-tabs.tsx';
import { Popup } from './popup.tsx';
import { TabView } from './tab-view.tsx';

export function Frame({ stopped }: { stopped: { why?: string } | null }) {
  useOldData(stopped);
  return (
    <BesideName>
      <BehindContext value>
        <Page />
      </BehindContext>
      <Over />
    </BesideName>
  );
}

const Over = () => <Popup links={useOver()} />;

function Page() {
  const { id: project, setup, you } = useProject();
  const place = usePlace();
  const { pages } = setup;
  const open = openIn(setup, place);
  const { page, tab } = open;
  const home = useHome(setup, open);
  return (
    <>
      <title>{[setup.name, page?.name].filter(Boolean).join(', ')}</title>
      <Header
        you={you}
        project={{ id: project, name: setup.name, home }}
        pages={pages}
        page={page}
        notices={setup.notices}
      />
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
