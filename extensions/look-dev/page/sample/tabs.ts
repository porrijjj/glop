/** The lists in the examples of views: the same few records, as each view wants them. */
import { listOf } from './lists.ts';

const WORK = ['epic', 'task', 'asset'];
const COLUMNS = ['status', 'progress', 'assignee', 'priority', 'place', 'due', 'at'];
export const FEW = ['lantern', 'narrow', 'boat', 'glowcap', 'rope'];

/** Under each status, with the tasks of an epic below it. */
const BY_STATUS = [
  { choice: 'in-progress', records: ['pier', '-hook', 'boat'] },
  { choice: 'to-do', records: ['cage', 'barrels', 'rope'] },
  { choice: 'done', records: ['glowcap', 'gulls'], open: false },
];
const byStatus = { types: WORK, group: 'status' };

export const LIST = listOf({ ...byStatus, view: 'list' }, BY_STATUS);
export const GRID = listOf({ view: 'grid', types: ['asset'] }, [{ records: FEW }]);
export const TABLE = listOf({ ...byStatus, view: 'table', columns: COLUMNS }, BY_STATUS);
export const BOARD = listOf({ view: 'board', types: ['task'], group: 'status' }, [
  { choice: 'to-do', records: ['cage', 'barrels'] },
  { choice: 'in-progress', records: ['hook'] },
  { choice: 'in-review', records: ['bracket'] },
  { choice: 'done', records: ['gulls'] },
]);
