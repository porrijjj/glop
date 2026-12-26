/** The page every project starts with. It is written into the project, which can change it like any other page. */
import type { Pages } from './formats.ts';

const ITEMS = { data: 'work', nest: ['records'], views: ['grid', 'list', 'table', 'board'], sort: '-at' };

export const WORK: Pages['pages'][number] = {
  id: 'work',
  name: 'Work',
  icon: 'task',
  tabs: [
    {
      ...ITEMS,
      id: 'open',
      name: 'Open work',
      icon: 'task',
      filter: { 'status-category': 'open' },
      group: 'status-category',
      columns: 'all',
    },
    {
      ...ITEMS,
      id: 'completed',
      name: 'Completed work',
      icon: 'passed',
      filter: { 'status-category': ['done', 'canceled'] },
    },
    { id: 'activity', name: 'Activity', icon: 'clock', views: ['timeline'], data: 'activity' },
  ],
};
