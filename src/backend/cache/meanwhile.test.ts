/** What others do between asking a storage and taking in what it said. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as formats from '#backend/files/formats.ts';
import { filesOf, madeOf, PAGES, PROPERTIES, textOf } from '#backend/files/places.ts';
import { fill, put, remove, taskNamed } from '#backend/files/sample.ts';
import type { How } from './how.ts';
import { ALONE, look, opened, seenIn } from './sample-open.ts';
import { RandomProject } from './sample.ts';
import { takeSome } from './take-some.ts';
import { takeWhole } from './take-whole.ts';

let root: string;
let mine: ReturnType<typeof opened>;
let other: typeof mine;
let task: { readonly id: string; readonly place: string };
beforeEach(async () => {
  ({ root } = new RandomProject(1));
  task = fill(root, (all) => all.record(taskNamed('Whisk'), { what: 'created', to: 'to-do' }));
  [mine, other] = [opened(root), opened(root)];
  await look(mine);
});
afterEach(() => {
  mine.close();
  other.close();
  remove(root);
});

/** The names of the tasks that weren't there from the start. */
const names = () => {
  const all = mine.ask(({ db }) => db.all<[string]>("select name from items where type = 'task'").flat());
  return all.filter((name) => !name.startsWith('Buy'));
};
const rename = (name: string) => {
  put(root, textOf(task.place), JSON.stringify({ format: formats.task.number, ...taskNamed(name) }));
};
/** Somebody does this each time after everything was asked and before it is taken in. */
const after = (work: () => Promise<unknown>): How => ({
  ...ALONE,
  change: async (steps) => {
    await work();
    return ALONE.change(steps);
  },
});

test('a look at everything keeps what another Glopper took in meanwhile, and says where that was', async () => {
  rename('Older');
  const { seen, looks } = await seenIn(mine);
  const how = after(async () => {
    rename('The newest');
    await look(other);
  });
  const { again } = await takeWhole(mine.taking, seen, { looks, how });
  expect([...again]).toEqual([textOf(task.place)]);
  expect(names()).toEqual(['The newest']);
});

test('what somebody saw before another Glopper took in more never takes that out again', async () => {
  const { seen, looks } = await seenIn(mine);
  fill(root, (all) => all.record(taskNamed('Rolling pin'), { what: 'created', to: 'to-do' }));
  rename('The newest');
  await look(other);
  await takeWhole(mine.taking, seen, { looks, how: ALONE });
  expect(names().toSorted()).toEqual(['Rolling pin', 'The newest']);
});

test('a few places are asked again when somebody took in something newer there, but not without end', async () => {
  const wanted = new Map([[textOf(task.place), false]]);
  let saves = 0;
  const save = async () => {
    saves += 1;
    rename(`Saved${' again'.repeat(saves)}`);
    await look(other);
  };
  const twice = vi
    .fn<() => Promise<void>>(() => Promise.resolve())
    .mockImplementationOnce(save)
    .mockImplementationOnce(save);
  rename('Older');
  expect(await takeSome(mine.taking, wanted, after(twice))).toBeDefined();
  expect(names()).toEqual(['Saved again again']);
  rename('Older');
  expect(await takeSome(mine.taking, wanted, after(save))).toBeUndefined();
  expect(saves).toBeLessThan(10);
});

test('nothing stays of a look that fails halfway', async () => {
  const version = mine.version();
  rename('Halfway');
  const { seen, looks } = await seenIn(mine);
  const how: How = {
    ...ALONE,
    change: (steps) =>
      ALONE.change(function* halfway(contents) {
        const going = steps(contents);
        going.next();
        yield;
        going.throw(new Error('Stop'));
        return yield* going;
      }),
  };
  await expect(takeWhole(mine.taking, seen, { looks, how })).rejects.toThrow('Stop');
  expect([mine.version(), names()]).toEqual([version, ['Whisk']]);
});

test('a first look asks once for each file that is read as text, and for nothing else', async () => {
  const { root: made } = new RandomProject(1);
  const { id, place } = fill(made, (all) => all.record(taskNamed('Whisk'), { what: 'created', to: 'to-do' }));
  const others = [`${madeOf(place)}/film.mp4`, `${madeOf(place)}/work.json`, `${filesOf(place, id)}/notes.json`];
  for (const one of [...others, PAGES, PROPERTIES]) put(made, one, '{}');
  const first = opened(made);
  const texts = vi.spyOn(first.storage, 'texts');
  await look(first);
  const asked = texts.mock.calls.flatMap(([places]) => places);
  const read = first.ask(({ db }) => db.all<[string]>('select place from texts where text is not null').flat());
  first.close();
  remove(made);
  expect(asked.toSorted()).toEqual(read.toSorted());
});
