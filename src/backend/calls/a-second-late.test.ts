/** What people do most, also where every answer takes a second. `npm run test-late` runs it like that. */
import { expect, test } from 'vitest';
import { INSTALLED, statusesWith } from '#backend/cache/sample-extension.ts';
import { ANN, addProject, addSample, addUser, fill, newProject, put, remove } from '#backend/files/sample.ts';
import * as places from '#backend/files/places.ts';
import * as formats from '#backend/files/formats.ts';
import { Asking } from './ask-all.ts';
import { Here } from './here.ts';
import { eventsIn } from './sample.ts';

/** A project that stays open as on the page, with a question for Ann. */
async function during(work: (asking: Asking, question: { name: string; comment: string }) => Promise<void>) {
  const root = newProject();
  addProject(root, 'cakes');
  put(root, places.STATUSES, JSON.stringify({ format: formats.statuses.number, ...statusesWith('Doing') }));
  const question = fill(root, (all) => {
    addUser(all, 'Ann', ANN);
    const { milk } = addSample(root, all, 'late');
    const asks = { text: 'Fresh?', question: { options: ['Yes', 'No'], for: [ANN] } };
    return { name: milk.id, comment: all.happened(milk.place, { what: 'commented', who: { user: ANN }, ...asks }) };
  });
  const here = new Here([{ id: 'bakery', folder: root }], INSTALLED, root, { isThorough: true });
  try {
    await work(new Asking(here, 'bakery'), question);
  } finally {
    here.close();
    remove(root);
  }
}

test.concurrent('a project opens', () =>
  during(async (asking, { name }) => {
    expect((await asking.show({ name })).row.name).toBe('Buy milk late');
  }));

/** What its activity shows of each comment, the newest first. */
const commentsOf = async (asking: Asking, name: string) =>
  eventsIn(await asking.find({ tab: `${name}/activity` })).map(({ comment }) => comment);

test.concurrent('a comment is saved, and shows at once', () =>
  during(async (asking, { name }) => {
    const { comment } = await asking.comment({ name, text: 'From the farm', by: ANN });
    expect((await commentsOf(asking, name)).map((one) => one?.id)).toContain(comment.id);
  }));

test.concurrent('of two quick answers the last one stays', () =>
  during(async (asking, { name, comment }) => {
    await Promise.all(['Yes', 'No'].map((option) => asking.answer({ name, comment, option, by: ANN })));
    const asked = (await commentsOf(asking, name)).find((one) => one?.id === comment);
    expect(asked?.question?.options).toEqual([
      { text: 'Yes', by: [] },
      { text: 'No', by: [ANN] },
    ]);
  }));
