/** The made-up project: a small harbor with every kind of record, and as many tasks as anyone wants. */
import type { IconName } from '#calls/shapes/icons.ts';
import { eventsOf } from './events.ts';
import type { Gathers, Property, Row, Setup, World } from './world.ts';

const choice = (name: string) => ({ id: name.toLowerCase().replaceAll(' ', '-'), name });
const status = (name: string, tone: 'plain' | 'blue' | 'green' | 'red', category: string, hollow = false) => {
  return { ...choice(name), tone, category, ...(hollow && { hollow }) };
};
const pills = (name: string, icon: IconName, color: string, names: readonly string[]): Property => {
  return { ...choice(name), kind: 'choice', icon, color, choices: names.map(choice) };
};
/** One whose choices are records or names, and no labels. */
const naming = (name: string, more: Partial<Property> = {}): Property => {
  return { ...choice(name), kind: 'choice', names: true, ...more };
};

const properties: Property[] = [
  { id: 'name', name: 'Name', kind: 'text' },
  naming('Type', { choices: ['Epic', 'Task', 'Asset', 'User'].map(choice) }),
  {
    id: 'status',
    name: 'Status',
    kind: 'choice',
    choices: [
      status('To do', 'plain', 'to-do'),
      status('In progress', 'blue', 'in-progress'),
      status('In review', 'blue', 'in-progress', true),
      status('Needs changes', 'red', 'in-progress'),
      status('Done', 'green', 'done'),
      status('Canceled', 'green', 'canceled', true),
      status('Invalid', 'red', 'in-progress', true),
      status('Working', 'blue', 'working'),
      status('Free', 'plain', 'free'),
    ],
  },
  naming('Status category', {
    choices: ['To do', 'In progress', 'Done', 'Canceled'].map(choice),
  }),
  naming('Epic', { icon: 'layers' }),
  pills('Asset type', 'type', 'olive', ['Prop', 'Creature', 'Building']),
  pills('Stage', 'stage', 'violet', ['Reference', 'Shape', 'Refinement', 'Color']),
  naming('Assignee', { icon: 'person', none: 'Unassigned' }),
  naming('Requested by', { icon: 'person', none: 'Unknown' }),
  pills('Milestone', 'star', 'lime', ['Level 1', 'Level 2', 'Release']),
  pills('Priority', 'flag', 'indigo', ['Must have', 'Nice to have']),
  pills('Location', 'pin', 'cyan', ['Pier', 'Market', 'Shore']),
  pills('Tags', 'tag', 'gray', ['Animated', 'Glows', 'Carried by the player from the first level to the last']),
  naming('Branch', { none: 'No branch' }),
  { id: 'progress', name: 'Progress', kind: 'share' },
  { id: 'due', name: 'Due', kind: 'date' },
  { id: 'open-work', name: 'Open work', kind: 'number' },
  { id: 'comments', name: 'Comments', kind: 'number' },
  naming('By', { icon: 'person', none: 'Unknown' }),
  naming('App', { none: 'Not recorded' }),
  { ...naming('AI', { none: 'Not recorded' }), id: 'ai' },
  { id: 'at', name: 'Updated', kind: 'date-time' },
  { id: 'created', name: 'Created', kind: 'date-time' },
];

const WORK = ['status', 'stage', 'milestone', 'priority', 'location', 'tags', 'assignee', 'due', 'progress'];
const type = (name: string, icon: IconName, shows: string[]): Setup['types'][number] => ({
  ...choice(name),
  article: /^[AEIO]/u.test(name) ? 'an' : 'a',
  many: `${name.toLowerCase()}s`,
  icon,
  picture: name === 'User' ? 'face' : 'cover',
  shows,
  comments: name !== 'User',
  document: false,
});

const ALL = ['list', 'grid', 'table', 'board'];
const tab = (id: string, name: string, icon: IconName, first = 'grid') => {
  return { id, name, icon, views: ALL, first, filtered: true };
};

const PEOPLE = [
  { id: 'iris', name: 'Iris', letters: 'IR', color: 'violet', shape: 'circle', userType: 'Person' },
  { id: 'theo', name: 'Theo', letters: 'TH', color: 'orchid', shape: 'circle', userType: 'Person' },
  { id: 'modeler', name: 'Modeler', letters: 'MO', color: 'teal', shape: 'square', userType: 'Agent' },
  { id: 'level-builder', name: 'Level builder', letters: 'LB', color: 'cyan', shape: 'square', userType: 'Agent' },
] as const;

const users = PEOPLE.map(({ id, name, ...face }) => ({
  id,
  name,
  userType: face.userType === 'Agent' ? ('agent' as const) : ('person' as const),
  face,
}));
const view = (name: string, icon: IconName, more: Partial<Setup['views'][number]> = {}): Setup['views'][number] => ({
  ...choice(name),
  icon,
  lines: 'groups',
  opens: 'over',
  ...more,
});
const views = [
  view('List', 'list', { opens: 'beside' }),
  view('Grid', 'grid'),
  view('Table', 'table'),
  view('Board', 'board', { lines: 'columns' }),
  view('Timeline', 'clock', { lines: 'days' }),
];

const setup: Setup = {
  name: 'Saltport',
  you: users[0] ?? null,
  users,
  pages: [
    {
      id: 'overview',
      name: 'Overview',
      icon: 'house',
      tabs: [
        tab('open-work', 'Open work', 'task'),
        tab('completed-work', 'Completed work', 'passed'),
        tab('assets', 'Assets', 'shapes', 'list'),
        tab('team', 'Team', 'people'),
        { ...tab('activity', 'Activity', 'clock', 'timeline'), views: ['timeline'], filtered: false },
      ],
    },
    {
      id: 'tasks',
      name: 'Tasks',
      icon: 'task',
      tabs: [
        tab('statuses', 'By status', 'board'),
        tab('all', 'All', 'list', 'list'),
        tab('release-tasks', 'Release tasks', 'star'),
      ],
    },
  ],
  sections: [
    { ...tab('work', 'Work', 'board', 'table'), views: ['grid', 'table'] },
    { ...tab('assets', 'Assets', 'shapes'), views: ['grid', 'table'] },
    { ...tab('activity', 'Activity', 'clock', 'timeline'), views: ['timeline'], filtered: false },
  ],
  types: [
    type('Epic', 'layers', [...WORK, 'open-work', 'comments', 'at']),
    type('Task', 'task', [...WORK, 'comments', 'at']),
    type('Asset', 'shapes', [...WORK, 'comments', 'at']),
    type('User', 'person', ['status', 'open-work', 'at']),
    type('Event', 'clock', []),
  ],
  properties,
  workflow: [
    { id: 'needs changes', name: 'Needs changes', tone: 'red' },
    { id: 'in review', name: 'In review', tone: 'blue', weak: true },
    { id: 'in progress', name: 'In progress', tone: 'blue' },
    { id: 'to do', name: 'To do', tone: 'plain' },
    { id: 'waiting', name: 'Waiting', tone: 'plain', weak: true },
    { id: 'done', name: 'Done', tone: 'green' },
  ],
  views,
  fileTypes: [{ id: 'image', name: 'Image', icon: 'image' }],
  notices: [],
  extensions: [],
};

const isWork = ({ type: is }: Row) => is !== 'user';
const isOver = ({ status: is }: Row) => is === 'done' || is === 'canceled';
const tabs: Record<string, Gathers> = {
  'overview/open-work': {
    has: (row) => isWork(row) && !isOver(row),
    group: 'status-category',
    sort: 'at',
    down: true,
    nests: true,
  },
  'overview/completed-work': { has: (row) => isWork(row) && isOver(row), sort: 'at', down: true },
  'overview/assets': { has: ({ type: is }) => is === 'asset', sort: 'at', down: true },
  'overview/team': { has: ({ type: is }) => is === 'user', sort: 'name', down: false },
  'overview/activity': { has: () => false, log: () => true, sort: 'at', down: true },
  'tasks/statuses': { has: ({ type: is }) => is === 'task', group: 'status', sort: 'at', down: true },
  'tasks/all': { has: ({ type: is }) => is === 'task', sort: 'at', down: true },
  'tasks/release-tasks': { has: () => false, types: ['task'], sort: 'at', down: true },
};

/** What belongs to a record: the work of an epic, some assets of the first task, and what happened to it or somebody did. */
const sections: World['sections'] = {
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

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 2, 12, 20);
/** Each earlier than the one before. */
const before = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

const user = ({ id, name, ...face }: (typeof PEOPLE)[number], i: number): Row => {
  const busy = i % 2 === 0;
  return {
    id,
    name,
    type: 'user',
    face,
    status: busy ? 'working' : 'free',
    properties: { at: before(i * 700), ...(busy && { 'open-work': 5 }) },
    ...(busy && { works: { records: ['epic-0', `task-${i}`, 'lantern'], more: 2 } }),
  };
};

const EPICS = ['Dress the harbor', 'Make the harbor sound right', 'Get the store page ready'];
const epic = (name: string, i: number): Row => ({
  id: `epic-${i}`,
  name,
  type: 'epic',
  status: 'in-progress',
  about: 'Fill the pier and the market so the harbor looks lived in from the first step ashore.',
  properties: {
    epic: [`epic-${i}`],
    milestone: ['level-2'],
    assignee: ['iris'],
    due: '2026-03-18',
    progress: [0.33, 0.996, 1][i] ?? 0,
    'open-work': 4,
    at: before(100 + i),
  },
});

const stage = (id: string, workflow?: string) => {
  return { id, planned: 1, finished: Number(workflow === 'done'), ...(workflow !== undefined && { workflow }) };
};
const asset = (id: string, name: string, more: Partial<Row>): Row => ({
  id,
  name,
  type: 'asset',
  status: 'in-review',
  about: 'Hangs along the pier and lights up at dusk.',
  stages: [stage('reference', 'done'), stage('shape', 'in review'), stage('refinement', 'waiting'), stage('color')],
  ...more,
  properties: { 'asset-type': ['prop'], stage: ['shape'], tags: ['glows'], at: before(200), ...more.properties },
});
const ASSETS = [
  asset('lantern', 'Harbor lantern', { status: 'needs-changes', properties: { comments: 4, epic: ['epic-0'] } }),
  asset('tall-lantern', 'Harbor lantern, tall', {
    fork: { origin: 'lantern', name: 'Harbor lantern', stage: 'shape' },
    properties: { tags: ['animated', 'glows', 'carried-by-the-player-from-the-first-level-to-the-last'] },
  }),
  asset('old-barrel', 'Old barrel', {
    status: 'invalid',
    problems: { first: 'reference: maker cannot review their own work', count: 2 },
  }),
  asset('gull', 'Dock gull that circles over the harbor and steals food from every market stall', {
    status: 'done',
    properties: { 'asset-type': ['creature'], stage: ['color'] },
  }),
];

const DO = ['Draw', 'Check', 'Fix', 'Measure', 'Rename', 'Light', 'Record', 'Sort'];
const WHAT = ['the harbor', 'the lamp', 'a rope bridge', 'the menu music', 'the market', 'the old boat', 'the map'];
const TURNS = ['to-do', 'in-progress', 'in-review', 'done'];
const pick = <T>(all: readonly T[], i: number) => all.slice(i % all.length, (i % all.length) + 1);
const LONG = 'Mount a lantern on every second post so the pier reads clearly at dusk. ';

const task = (i: number): Row => ({
  id: `task-${i}`,
  name: `${DO[i % DO.length]} ${WHAT[Math.floor(i / DO.length) % WHAT.length]} ${i + 1}`,
  type: 'task',
  status: TURNS[i % TURNS.length] ?? '',
  ...(i % 3 > 0 && { about: LONG.repeat(i % 5) || 'Group in stacks of two and three.' }),
  properties: {
    milestone: pick(['level-1', 'level-2', 'release'], i),
    ...(i % 2 === 0 && { priority: pick(['must-have', 'nice-to-have'], i / 2) }),
    ...(i % 3 === 0 && { location: pick(['pier', 'market', 'shore'], i / 3), assignee: pick(['iris', 'modeler'], i) }),
    ...(i % 7 === 0 && { epic: pick(['epic-0', 'epic-1'], i), branch: ['pier-lanterns'] }),
    ...(i % 5 === 0 && { due: new Date(NOW + (i % 30) * DAY).toISOString().slice(0, 10), comments: 1 + (i % 4) }),
    at: before(10 * (i + 1)),
  },
});

const ofEpic = (row: Row) => (Array.isArray(row.properties['epic']) ? row.properties['epic'].map(String) : []);

/** Its records, with this many tasks among them. */
export function saltport(count: number): World {
  const tasks = Array.from({ length: count }, (_, i) => task(i));
  return worldOf([...EPICS.map(epic), ...tasks, ...ASSETS, ...PEOPLE.map(user)]);
}

export function worldOf(rows: Row[]): World {
  const parents = new Map(rows.map((row) => [row.id, ofEpic(row).filter((id) => id !== row.id)]));
  return { setup, rows, events: eventsOf(rows, NOW), tabs, sections, above: (id) => parents.get(id) ?? [] };
}

/** One that has just been made. */
export const fresh = (id: string, at: Date): Row => {
  return { id, name: id, type: 'task', status: 'to-do', properties: { at: at.toISOString() } };
};
