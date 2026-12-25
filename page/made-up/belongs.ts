import type { Row, World } from './world.ts';

export const ofEpic = (row: Row) => (Array.isArray(row.properties['epic']) ? row.properties['epic'].map(String) : []);

/** What belongs to a record: the work of an epic, some assets of the first task, and what happened to it or somebody did. */
export const sections: World['sections'] = {
  work: (record) => ({
    has: (row) => row.id !== record && ofEpic(row).includes(record),
    group: 'status-category',
    sort: 'at',
    down: true,
  }),
  assets: (record) => ({ has: (row) => record === 'task-0' && row.type === 'asset', sort: 'at', down: true }),
  activity: (record) => ({
    has: () => false,
    log: (event) => event.record === record || (event.who && 'user' in event.who && event.who.user === record) === true,
    sort: 'at',
    down: true,
  }),
};
