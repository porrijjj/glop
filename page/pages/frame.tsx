/** The frame around every page: which page, which tab, and what somebody should know first. */
import { useEffect } from 'react';
import { toAddress, usePlace } from '#page/data/address.ts';
import { useLost } from '#page/data/connection.ts';
import { remember, remembered } from '#page/data/memory.ts';
import { useProject } from '#page/data/project.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Tabs } from '#page/pieces/tabs.tsx';
import { Header } from './header.tsx';
import { TabView } from './tab-view.tsx';

const HOME = 'overview';

export function Frame() {
  const { id: project, setup } = useProject();
  const place = usePlace();
  const lost = useLost();
  const { pages } = setup;
  const page = pages.find(({ id }) => id === place.page) ?? pages[0];
  const tab = page?.tabs.find(({ id }) => id === place.tab) ?? page?.tabs[0];

  // The project's name leads to Overview, or to the first page without one, at the address it had when you left it
  const home = pages.find(({ id }) => id === HOME) ?? pages[0];
  const here = toAddress({ page: page?.id, tab: tab?.id });
  useEffect(() => {
    if (page && page === home) remember('home', project, here);
  }, [page, home, project, here]);

  return (
    <>
      <title>{[setup.name, page?.name].filter(Boolean).join(', ')}</title>
      <Header
        project={setup.name}
        home={remembered('home', project) ?? toAddress({ page: home?.id })}
        pages={pages}
        page={page}
      />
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
      {lost && <NotRunning />}
      <Notices notices={setup.notices} />
      <main className="flex min-h-0 flex-1 flex-col">
        {page && tab ? (
          <TabView key={`${page.id}/${tab.id}`} page={page.id} tab={tab} />
        ) : (
          <Says>No assets or tasks yet. They appear here once saved.</Says>
        )}
      </main>
    </>
  );
}

const NotRunning = () => (
  <output className="mx-side mt-3 block flex-none text-amber">
    <Icon name="warning" className="mr-1" />
    glop isn’t running. What you see may be old, and this page goes on by itself once glop is back.
  </output>
);

function Notices({ notices }: { notices: readonly string[] }) {
  if (notices.length === 0) return null;
  return (
    <details className="mx-side mt-3 max-h-2/5 flex-none overflow-auto text-amber">
      <summary className="cursor-pointer">
        <Icon name="warning" className="mr-1" />
        {notices.length === 1 ? '1 warning' : `${notices.length} warnings`}
      </summary>
      <ul className="mt-2 ml-5 list-disc text-ink">
        {notices.map((notice) => (
          <li key={notice}>{notice}</li>
        ))}
      </ul>
    </details>
  );
}
