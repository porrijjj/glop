/** What people do most, also where every answer takes a second. `npm run test-late` runs it like that. */
import { expect, test } from 'vitest';
import type { Now } from '#backend/cache/now.ts';
import { INSTALLED, statusesWith } from '#backend/cache/sample-extension.ts';
import { ANN, addProject, addSample, addUser, fill, newProject, put, taskNamed } from '#backend/files/sample.ts';
import * as places from '#backend/files/places.ts';
import * as formats from '#backend/files/formats.ts';
import { Asking } from './ask-all.ts';
import { Here } from './here.ts';
import { THREAD } from './looking-program.ts';
import { eventsIn } from './sample.ts';

interface Open {
  readonly asking: Asking;
  readonly here: Here;
  readonly root: string;
  /** The task with a question for Ann, and that question. */
  readonly name: string;
  readonly comment: string;
}

/** A project that stays open as on the page. Its folder goes with the others at the end, since the thread lets go of it later. */
async function during(work: (open: Open) => Promise<void>) {
  const root = newProject();
  addProject(root, 'cakes');
  put(root, places.STATUSES, JSON.stringify({ format: formats.statuses.number, ...statusesWith('Doing') }));
  const question = fill(root, (all) => {
    addUser(all, 'Ann', ANN);
    const { milk } = addSample(root, all, 'late');
    const asks = { text: 'Fresh?', question: { options: ['Yes', 'No'], for: [ANN] } };
    return { name: milk.id, comment: all.happened(milk.place, { what: 'commented', who: { user: ANN }, ...asks }) };
  });
  const here = new Here([{ id: 'bakery', folder: root }], INSTALLED, root, { isThorough: true, thread: THREAD });
  try {
    await work({ asking: new Asking(here, 'bakery'), here, root, ...question });
  } finally {
    here.close();
  }
}

test.concurrent('a project opens', () =>
  during(async ({ asking, name }) => {
    expect((await asking.show({ name })).row.name).toBe('Buy milk late');
  }));

/** What its activity shows of each comment, the newest first. */
const commentsOf = async (asking: Asking, name: string) =>
  eventsIn(await asking.find({ tab: `${name}/activity` })).map(({ comment }) => comment);

test.concurrent('a comment is saved, and shows at once', () =>
  during(async ({ asking, name }) => {
    const { comment } = await asking.comment({ name, text: 'From the farm', by: ANN });
    expect((await commentsOf(asking, name)).map((one) => one?.id)).toContain(comment.id);
  }));

test.concurrent('of two quick answers the last one stays', () =>
  during(async ({ asking, name, comment }) => {
    await Promise.all(['Yes', 'No'].map((option) => asking.answer({ name, comment, option, by: ANN })));
    const asked = (await commentsOf(asking, name)).find((one) => one?.id === comment);
    expect(asked?.question?.options).toEqual([
      { text: 'Yes', by: [] },
      { text: 'No', by: [ANN] },
    ]);
  }));

const names = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();

/** So many that a change is through long before the last one is heard, unless it waits for that. */
const PULLED = ['Oats', 'Barley', 'Spelt', 'Millet', 'Corn', 'Rice', 'Teff', 'Rye'];

test.concurrent('a change knows all that Git brought right before it', () =>
  during(async ({ asking, here, root, name }) => {
    await asking.show({ name });
    fill(root, (all) => {
      for (const one of PULLED) all.record(taskNamed(one), { what: 'created', to: 'to-do' });
    });
    const known = await here.change('bakery', (now) => {
      const before = names(now);
      return () => before;
    });
    expect(known).toEqual(expect.arrayContaining(PULLED));
  }));
