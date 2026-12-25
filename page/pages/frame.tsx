/** The frame around every page: which page, which tab, and what somebody should know first. */
import { usePlace } from '#page/data/address.ts';
import { useProject } from '#page/data/project.ts';
import { Says } from '#page/pieces/says.tsx';
import { BesideName } from './beside-name.tsx';
import { Header } from './header.tsx';
import { useHome } from './home.ts';
import { PageTabs } from './page-tabs.tsx';
import { Popup } from './popup.tsx';
import { TabView } from './tab-view.tsx';
import { Warnings } from './warnings.tsx';

export function Frame({ stopped }: { stopped: { why?: string } | null }) {
  const { setup } = useProject();
  const place = usePlace();
  const { pages } = setup;
  const page = pages.find(({ id }) => id === place.page) ?? pages[0];
  const tab = page?.tabs.find(({ id }) => id === place.tab) ?? page?.tabs[0];

  const home = useHome(pages, page, tab?.id);
  return (
    <>
      <title>{[setup.name, page?.name].filter(Boolean).join(', ')}</title>
      <Header project={setup.name} home={home} pages={pages} page={page} />
      {page && page.tabs.length > 1 ? (
        <PageTabs key={page.id} page={page} open={tab?.id} />
      ) : (
        <div className="flex-none border-b border-line" />
      )}
      <Warnings notices={setup.notices} stopped={stopped} />
      <main className="flex min-h-0 flex-1 flex-col">
        {page && tab ? (
          <TabView key={`${page.id}/${tab.id}`} page={page.id} tab={tab} />
        ) : (
          <Says>
            {page
              ? `Page ${page.name} is not available. The extension that provides it may not be installed.`
              : 'No assets or tasks yet. They appear here once saved.'}
          </Says>
        )}
      </main>
      <Popup links={place.over ?? []} />
      <BesideName />
    </>
  );
}
