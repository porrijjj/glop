/** Made-up records for the page to show until the backend is there. Nothing here is how glop will really work. */
import { on } from 'node:events';
import { Readable } from 'node:stream';
import type { Answers, Output, Question } from './server.ts';

interface Task {
  id: string;
  name: string;
  status: string;
}

const STATUSES = [
  { id: 'to do', name: 'To do', tone: 'plain' as const },
  { id: 'in progress', name: 'In progress', tone: 'blue' as const },
  { id: 'in review', name: 'In review', tone: 'blue' as const, hollow: true },
  { id: 'done', name: 'Done', tone: 'green' as const },
];
const DO = ['Draw', 'Check', 'Fix', 'Measure', 'Rename', 'Light', 'Record', 'Sort'];
const WHAT = ['the harbor', 'the lamp', 'a rope bridge', 'the menu music', 'the market', 'the old boat', 'the map'];

const taskAt = (i: number): Task => ({
  id: `task-${i}`,
  name: `${DO[i % DO.length]} ${WHAT[Math.floor(i / DO.length) % WHAT.length]} ${i + 1}`,
  status: STATUSES[i % STATUSES.length]?.id ?? '',
});

/** One project with this many tasks, which can be changed while the page shows them. */
export function madeUp(count: number) {
  const tasks = Array.from({ length: count }, (_, i) => taskAt(i));
  const changes = new EventTarget();
  let version = 1;
  const now = () => ({ project: 'saltport', version: String(version) });
  const change = (does: () => void) => {
    does();
    version += 1;
    changes.dispatchEvent(new Event('change'));
  };
  const take = (id: string) => {
    const at = tasks.findIndex((task) => task.id === id);
    return tasks.splice(at, 1);
  };
  const answers: Answers = {
    projects: () => ({ projects: [{ id: 'saltport', name: 'Saltport', folder: 'games/saltport', state: 'ready' }] }),
    project: () => ({ ...setup, version: String(version) }),
    find: (question) => ({ ...find(tasks, question), version: String(version) }),
    show: ({ name: wanted }) => {
      const task = tasks.find(({ id }) => id === wanted);
      if (!task) throw new Error(`Nothing is called ${wanted}.`);
      return {
        row: rowOf(task),
        path: `tasks/${task.id}`,
        sections: [],
        problems: [],
        names: {},
        version: String(version),
      };
    },
    async *watch(_, signal) {
      yield now();
      yield* Readable.from(on(changes, 'change', { signal })).map(now);
    },
  };
  return {
    answers,
    add: (name: string) => change(() => tasks.unshift({ id: name, name, status: 'to do' })),
    remove: (id: string) => change(() => void take(id)),
    toTop: (id: string) => change(() => tasks.unshift(...take(id))),
  };
}

const rowOf = ({ id, name, status }: Task) => ({ id, name, status, type: 'task', properties: {} });

interface List {
  key: string;
  tasks: Task[];
}

function find(tasks: readonly Task[], question: Question<'find'>): Omit<Output<'find'>, 'version'> {
  const split = question.tab !== 'tasks/all';
  const lists = split
    ? STATUSES.map(({ id: key }) => ({ key, tasks: tasks.filter(({ status }) => status === key) }))
    : [{ key: 'all', tasks: [...tasks] }];
  const { lines, moved } = question.stretches ? stretched(lists, question.stretches) : firsts(lists, question);
  const arrangement = { filters: {}, group: split ? 'status' : 'none', sort: 'name', down: false };
  const groups = lists.map(({ key, tasks: { length } }) => {
    const value = split ? { value: { property: 'status', choice: key } } : {};
    return Object.assign({ key, depth: 0, count: length, lines: length, open: true }, value);
  });
  return {
    count: tasks.length,
    of: tasks.length,
    types: ['task'],
    uses: arrangement,
    starts: arrangement,
    nests: false,
    columns: ['status'],
    picture: 'icon',
    groups: question.headings ? groups : [],
    moved,
    lines,
    names: {},
  };
}

const linesOf = ({ key: under, tasks }: List, from: number, take: number) =>
  tasks.slice(from, from + take).map((task, i) => {
    return { key: task.id, under, at: from + i, depth: 0, children: 0, open: false, row: rowOf(task) };
  });

function firsts(lists: readonly List[], { under, from, take }: Question<'find'>) {
  let left = 200;
  const lines = lists.flatMap((list) => {
    if (under !== undefined && list.key !== under) return [];
    const start = typeof from === 'string' ? list.tasks.findIndex(({ id }) => id === from) : (from ?? 0);
    const some = start < 0 ? [] : linesOf(list, start, Math.min(take, left));
    left -= some.length;
    return some;
  });
  return { lines, moved: {} };
}

function stretched(lists: readonly List[], stretches: NonNullable<Question<'find'>['stretches']>) {
  const moved: Record<string, number> = {};
  for (const { under, follow } of stretches) {
    const list = lists.find(({ key }) => key === under);
    if (!list || !follow || under in moved) continue;
    const places = new Map(list.tasks.map(({ id }, at) => [id, at]));
    moved[under] = movedBy(
      follow.lines.map((line) => places.get(line)),
      follow.at,
    );
  }
  const lines = stretches.flatMap(({ under, from, take }) => {
    const list = lists.find(({ key }) => key === under);
    return list ? linesOf(list, Math.max(0, from + (moved[under] ?? 0)), take) : [];
  });
  return { lines, moved };
}

/** By how many lines most of these moved, which stood one after another from `at` on. */
function movedBy(now: readonly (number | undefined)[], at: number) {
  const votes = new Map<number, number>();
  for (const [i, place] of now.entries()) {
    if (place !== undefined) votes.set(place - at - i, (votes.get(place - at - i) ?? 0) + 1);
  }
  const most = Math.max(...votes.values());
  return [...votes].find(([, count]) => count === most)?.[0] ?? 0;
}

const tab = (id: string, name: string, icon: string) => {
  return { id, name, icon, views: ['list', 'grid'], first: 'list', filtered: false };
};

const setup: Omit<Output<'project'>, 'version'> = {
  name: 'Saltport',
  you: null,
  users: [],
  pages: [
    {
      id: 'tasks',
      name: 'Tasks',
      icon: 'board',
      tabs: [tab('statuses', 'By status', 'board'), tab('all', 'All', 'list')],
    },
    { id: 'team', name: 'Team', icon: 'people', tabs: [tab('everyone', 'Everyone', 'people')] },
  ],
  sections: [],
  types: [],
  properties: [{ id: 'status', name: 'Status', kind: 'choice', choices: STATUSES }],
  workflow: [],
  fileTypes: [],
  notices: [],
  extensions: [],
};
