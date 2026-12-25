/** The frame around every page: which page, which tab, and what somebody should know first. */
import { useEffect } from 'react';
import { toAddress, usePlace } from '#page/data/address.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { useProject } from '#page/data/project.ts';
import { Says } from '#page/pieces/says.tsx';
import { Tabs } from '#page/pieces/tabs.tsx';
import { Header } from './header.tsx';
import { Popup } from './popup.tsx';
import { TabView } from './tab-view.tsx';
import { Warnings } from './warnings.tsx';

const HOME = 'overview';

export function Frame({ stopped }: { stopped: { why?: string } | null }) {
  const { setup } = useProject();
  const place = usePlace();
  const { pages } = setup;
  const [left, setLeft] = useMemory(memory.home);
  const page = pages.find(({ id }) => id === place.page) ?? pages[0];
  const tab = page?.tabs.find(({ id }) => id === place.tab) ?? page?.tabs[0];

  // The project's name leads to Overview, or to the first page without one, at the address it had when you left it
  const home = pages.find(({ id }) => id === HOME) ?? pages[0];
  const here = toAddress({ ...place, page: page?.id, tab: tab?.id, over: [] });
  const back = page === home ? here : (left ?? toAddress({ page: home?.id }));
  useEffect(() => {
    if (page && page === home) setLeft(here);
  }, [page, home, here, setLeft]);

  return (
    <>
      <title>{[setup.name, page?.name].filter(Boolean).join(', ')}</title>
      <Header project={setup.name} home={back} pages={pages} page={page} />
      {page && page.tabs.length > 1 ? (
        <Tabs
          key={page.id}
          label={page.name}
          open={tab?.id}
          tabs={page.tabs.map((one) => ({ ...one, href: toAddress({ page: page.id, tab: one.id }) }))}
        />
      ) : (
        <div className="flex-none border-b border-line" />
      )}
      <Warnings notices={setup.notices} stopped={stopped} />
      <main className="flex min-h-0 flex-1 flex-col">
        {page && tab ? (
          <TabView key={`${page.id}/${tab.id}`} page={page.id} tab={tab} />
        ) : (
          <Says>No assets or tasks yet. They appear here once saved.</Says>
        )}
      </main>
      <Popup links={place.over ?? []} />
    </>
  );
}
