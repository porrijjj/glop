/** The tabs in the examples of views: the same few records, as each view wants them. */
import type { Has } from './whole.tsx';

const COLUMNS = ['status', 'assignee', 'due', 'at'];
const TASKS = ['hook', 'cage', 'barrels', 'gulls', 'bracket'];
const FEW = ['lantern', 'boat', 'narrow', 'toy', 'rope'];
const WORK = { types: ['tasks/epic', 'tasks/task'], records: ['pier', ...TASKS], nests: true } as const;

/** Those a tab can be switched to. */
export const VIEWS = ['list', 'grid', 'table', 'board'];

export const ASSETS = { view: 'grid', types: ['asset'], records: FEW } satisfies Has;

export const LIST: Has = { ...WORK, view: 'list', group: 'status' };
export const GRID: Has = { ...ASSETS, records: ['lantern', 'boat', 'toy'] };
export const TABLE: Has = {
  view: 'table',
  types: ['tasks/epic', 'tasks/task', 'asset'],
  records: ['pier', ...TASKS, ...FEW],
  nests: true,
  group: 'status',
  columns: COLUMNS,
};
export const BOARD: Has = {
  view: 'board',
  types: ['tasks/task'],
  records: ['hook', 'cage', 'bracket'],
  group: 'status',
  always: ['to-do', 'in-progress', 'in-review', 'done'],
};
