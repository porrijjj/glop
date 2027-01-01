/** Events that somebody corrects by hand, and those that nobody can read. */
import { readdirSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { addUser, fill, put, remove, taskNamed } from '#backend/files/sample.ts';
import type { How } from './how.ts';
import { ALONE, look, lookThoroughly, opened } from './sample-open.ts';
import { everything, madeAnew, RandomProject } from './sample.ts';
import { takeSome } from './take-some.ts';

let root: string;
let mine: ReturnType<typeof opened>;
beforeEach(() => {
  ({ root } = new RandomProject(1));
  mine = opened(root);
});
afterEach(() => {
  mine.close();
  remove(root);
});

const addByHand = (name: string) =>
  fill(root, (all) => all.record(taskNamed(name), { what: 'created', to: 'to-do' })).place;
const known = () => mine.ask(({ db }) => everything(db));

test.each([
  ['in its file', (place: string, text: string) => put(root, place, text)],
  [
    'with another file',
    (place: string, text: string) => {
      put(root, 'new.tmp', text);
      renameSync(join(root, 'new.tmp'), join(root, place));
    },
  ],
])('a comment that somebody corrects %s says so at once, and after a look at everything', async (_, correct) => {
  const task = addByHand('Whisk');
  const said = fill(root, (all) => {
    all.happened(task, { what: 'commented', text: 'Wrong wrod' });
    return all.writes.map(({ place }) => place).join('');
  });
  await lookThoroughly(mine);
  correct(said, readFileSync(join(root, said), 'utf8').replace('wrod', 'word'));
  await takeSome(mine.taking, new Map([[said, false]]), ALONE);
  expect(JSON.stringify(known())).toContain('Wrong word');
  expect(known()).toEqual(await madeAnew(root));
  await lookThoroughly(mine);
  expect(known()).toEqual(await madeAnew(root));
});

test('however many events nobody can read, a change that matters to all records begins again once at most', async () => {
  for (let n = 0; n < 10; n += 1) {
    const folder = `${addByHand(`Whisk ${n}`)}/activity`;
    const [event] = readdirSync(join(root, folder));
    put(root, `${folder}/${String(event).replace(/\w+\.json$/u, 'zzzzzzzzzz.json')}`, '{"format": 1, "broken');
  }
  await look(mine);
  const names = fill(root, (all) => {
    addUser(all, 'Bo');
    return new Map(all.writes.map(({ place }) => [place, true]));
  });
  let begun = 0;
  const change: How['change'] = (steps) => {
    begun += 1;
    return ALONE.change(steps);
  };
  expect(await takeSome(mine.taking, names, { ...ALONE, change })).toBeDefined();
  expect(begun).toBeLessThan(3);
  expect(known()).toEqual(await madeAnew(root));
});
