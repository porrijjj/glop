import { afterAll, expect, test } from 'vitest';
import { Database } from '#backend/cache/database.ts';
import type { Now } from '#backend/cache/now.ts';
import type { Change } from '#backend/files/change.ts';
import { taskNamed } from '#backend/files/sample.ts';
import { change } from '#backend/files/save.ts';
import { bakery } from './sample.ts';

const { root, here, end } = bakery();
afterAll(end);
const add = (name: string) => (all: Change) => all.record('tasks', taskNamed(name), { what: 'created', to: 'to-do' });
const names = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();

/** Keeps the cache busy like another program that takes in a large project. Gives how to stop. */
function busy(): () => void {
  const db = new Database(`${root}/.glop/cache.db`);
  const steps = db.changing(function* rest() {
    yield 0;
    yield 1;
  });
  steps.next();
  return () => {
    db.close(); // which takes back what it began
  };
}

test('a change waits for another program before it is saved, and is never saved twice after that', async () => {
  await here.look('bakery');
  change(root, add('Milk'));
  setTimeout(busy(), 300);
  const tried: string[] = [];
  const after = await here.change('bakery', (now, all) => {
    tried.push(...names(now).filter((name) => name === 'Milk'));
    add('Yeast')(all);
    setTimeout(busy(), 300); // right after it was saved
    return names;
  });
  expect(tried).toEqual(['Milk']);
  expect(after.filter((name) => name === 'Yeast')).toHaveLength(1);
});

const full = () => {
  throw new Error('disk is full');
};
test('what is saved is never said to have failed, whatever goes wrong after that', async () => {
  const saving = here.change('bakery', (_, all) => {
    add('Salt')(all);
    return full;
  });
  await expect(saving).rejects.toThrow(/^Your change was saved, so don't send it again.*disk is full$/u);
  expect(await here.ask('bakery', names)).toContain('Salt');
});
