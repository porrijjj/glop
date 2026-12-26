/** Answers from made-up records, for the page to show until the backend is there. Nothing here is how glop will really work. */
import { on } from 'node:events';
import { Readable } from 'node:stream';
import { commentsBy, told, type Told } from './comments.ts';
import { detailsOf, stepOf } from './details.ts';
import { finder, namesOf } from './find.ts';
import { pictureAt } from './picture.ts';
import { fresh, saltport, worldOf } from './saltport.ts';
import type { Answers } from './server.ts';
import { setUpBy } from './users.ts';
import type { Row, World } from './world.ts';

/** One project with this many tasks, which can be changed while the page shows them. `isSetUp` is whether somebody has said who they are. */
export function madeUp(count: number, isSetUp = true) {
  const world = saltport(count);
  const { answers, change } = answersOf(isSetUp ? world : { ...world, setup: { ...world.setup, you: null } });
  let clock = Date.UTC(2026, 2, 13);
  const now = () => new Date((clock += 1000));
  const newest = (row: Row) => ({ ...row, properties: { ...row.properties, at: now().toISOString() } });
  return {
    answers,
    add: (name: string) => change(({ rows }) => worldOf([fresh(name, now()), ...rows])),
    remove: (id: string) => change(({ rows }) => worldOf(rows.filter((row) => row.id !== id))),
    toTop: (id: string) => change(({ rows }) => worldOf(rows.map((row) => (row.id === id ? newest(row) : row)))),
  };
}

const PROJECTS = [{ id: 'saltport', name: 'Saltport', folder: 'games/saltport', state: 'ready' as const }];

/** Answers from any world, and how to put another in its place. Whoever watches hears of every change. */
function answersOf(first: World) {
  let [world, at] = [first, 1];
  const changes = new EventTarget();
  const version = () => String(at);
  const now = () => ({ project: 'saltport', version: version() });
  const { find, choices } = finder(() => world);
  const comments = commentsBy('theo');
  const said = (comment: Told, of?: string) => ({ comment, version: change((old) => told(old, comment, of)) });
  const answers: Answers = {
    projects: () => ({ you: world.setup.you, projects: PROJECTS }),
    open: ({ project }) => ({ project: PROJECTS.some(({ id }) => id === project) ? project : null }),
    init: ({ name = 'New' }) => ({ version: version(), project: PROJECTS[0]?.id ?? '', name }),
    project: () => ({ ...world.setup, version: version() }),
    find: (question) => ({ ...find(question), version: version() }),
    choices: (question) => ({ ...choices(question), version: version() }),
    show: ({ name: wanted }) => {
      const row = world.rows.find(({ id }) => id === wanted);
      if (!row) throw new Error(`Nothing is called ${wanted}.`);
      return { ...detailsOf(world, row), version: version() };
    },
    file: ({ path }) => ({
      file: pictureAt(path),
      of: stepOf(path) ?? comments.of,
      comments: comments.all(),
      alike: [],
      names: namesOf(world, [], { by: world.setup.users.map(({ id }) => id) }),
      version: version(),
    }),
    comment: (question) => said(comments.add(question), question.on ? undefined : question.name),
    reply: (question) => said(comments.answer(question)),
    resolve: (question) => said(comments.answer(question, true)),
    reopen: (question) => said(comments.answer(question, false)),
    ...setUpBy(
      () => world.setup,
      (setup) => (world = { ...world, setup }),
    ),
    async *watch(_, signal) {
      yield now();
      yield* Readable.from(on(changes, 'change', { signal })).map(now);
    },
  };
  const change = (to: (world: World) => World) => {
    world = to(world);
    at += 1;
    changes.dispatchEvent(new Event('change'));
    return version();
  };
  return { answers, change };
}
