import { toAddress } from '#page/data/address.ts';
import type { Setup } from '#page/data/project.ts';
import { iconOf } from '#page/pieces/icons.ts';
import { Tabs } from '#page/pieces/tabs.tsx';

interface Props {
  page: Setup['pages'][number];
  /** The ID of the one that is open. */
  open: string | undefined;
}

/** The tabs of a page. */
export const PageTabs = ({ page, open }: Props) => (
  <Tabs
    label={page.name}
    open={open}
    tabs={page.tabs.map(({ id, name, icon }) => ({
      id,
      name,
      ...(icon !== undefined && { icon: iconOf(icon) }),
      href: toAddress({ page: page.id, tab: id }),
    }))}
  />
);
