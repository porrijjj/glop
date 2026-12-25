/** Answers from made-up records, for the page to show until the backend is there. Nothing here is how glop will really work. */
import { on } from 'node:events';
import { Readable } from 'node:stream';
import type { Comment } from '#calls/shapes/activity.ts';
import { commentsBy } from './comments.ts';
import { detailsOf, stepOf } from './details.ts';
import { finder, namesOf } from './find.ts';
import { pictureAt } from './picture.ts';
import { fresh, saltport, worldOf } from './saltport.ts';
import type { Answers } from './server.ts';
import type { Row, World } from './world.ts';

/** One project with this many tasks, which can be changed while the page shows them. */
export function madeUp(count: number) {
  const { answers, change } = answersOf(saltport(count));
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

/** A comment on a record is in its log, and is there as it is now. */
function told({ events, ...world }: World, comment: Comment, record?: string): World {
  const isIt = (event: World['events'][number]) => event.comment?.id === comment.id;
  if (events.some(isIt)) return { ...world, events: events.map((one) => (isIt(one) ? { ...one, comment } : one)) };
  if (record === undefined) return { ...world, events };
  return { ...world, events: [{ ...comment, id: `said/${comment.id}`, record, says: 'Comment', comment }, ...events] };
}

const PROJECTS = [{ id: 'saltport', name: 'Saltport', folder: 'games/saltport', state: 'ready' as const }];

const peopleOf = ({ setup: { name, users } }: World) =>
  users.filter(({ userType }) => userType === 'person').map((user) => Object.assign({}, user, { projects: [name] }));

function personIn(world: World, as: string | undefined) {
  const person = peopleOf(world).find(({ id }) => id === as);
  if (!person) throw new Error('Only somebody on the team can be you here.');
  return person;
}

/** Answers from any world, and how to put another in its place. Whoever watches hears of every change. */
function answersOf(first: World) {
  let [world, at] = [first, 1];
  const changes = new EventTarget();
  const version = () => String(at);
  const now = () => ({ project: 'saltport', version: version() });
  const { find, choices } = finder(() => world);
  const comments = commentsBy('theo');
  const said = (comment: Comment, of?: string) => ({ comment, version: change((old) => told(old, comment, of)) });
  const answers: Answers = {
    projects: () => ({ you: world.setup.you, projects: PROJECTS }),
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
    people: () => ({ people: peopleOf(world) }),
    you: ({ as }) => {
      const you = personIn(world, as);
      world = { ...world, setup: { ...world.setup, you } };
      return { you };
    },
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
