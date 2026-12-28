/** What is in a tab that lists something, whether it is one of a page or of an open record. */
import type { ComponentProps } from 'react';
import { useViews } from '#page/data/views.ts';
import { SaysInMiddle } from '#page/pieces/middle.tsx';
import { ViewComing } from '#page/views/view-coming.tsx';
import { View } from '#page/views/view.tsx';
import { useTab } from './question.ts';

interface Props extends Pick<ComponentProps<typeof View>, 'beside'> {
  where: Parameters<typeof useTab>[0];
  tab: Parameters<typeof useTab>[1];
}

export function RecordsIn({ where, tab, ...more }: Props) {
  const { list, offers, view } = useTab(where, tab);
  const views = useViews(tab.views);
  const { found, error } = list;
  if (error && !found) return <SaysInMiddle says={error.message} />;
  if (!found || !offers) return <ViewComing view={views.find(({ id }) => id === view)} />;
  return <View {...{ tab, offers, ...more }} place={where.place} keeps={where.keeps} list={{ ...list, found }} />;
}
