import { afterAll, expect, test } from 'vitest';
import type { Now } from '#backend/cache/now.ts';
import { Project } from '#backend/cache/project.ts';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import type { Change } from '#backend/files/change.ts';
import { put, putHalf, remove, taskNamed } from '#backend/files/sample.ts';
import { look } from '#backend/files/look.ts';
import { change } from '#backend/files/save.ts';
import { looksOf } from './sample-looks.ts';

const { root } = new RandomProject(1);
afterAll(() => {
  remove(root);
});
const add = (name: string) => (all: Change) => all.record('tasks', taskNamed(name), { what: 'created', to: 'to-do' });
const says = ({ db }: Now) => db.all<[string]>("select said from items where kind = 'activity'").join();
const names = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();

test('a first look says how far it is, and one that is stopped halfway leaves nothing behind', () => {
  const project = new Project('bakery', root, INSTALLED);
  try {
    const steps = project.lookInSteps({ ...look(root), since: project.version() });
    const [first, second] = [steps.next().value, steps.next().value];
    expect(first).toBeGreaterThan(0);
    expect(second).toBeLessThan(1);
    expect(() => steps.throw(new Error('Stop'))).toThrow('Stop');
    expect(project.ask(names)).toEqual([]);
    project.look();
    expect(project.ask(names)).toContain('Ann');
  } finally {
    project.close();
  }
});

test('a change knows what another program saved right before it, and what it saved itself shows at once', async () => {
  const project = new Project('bakery', root, INSTALLED);
  const looks = looksOf();
  const again = () => looks.all({ project, folder: root });
  try {
    await looks.all({ project, folder: root });
    change(root, add('Whisk'));
    expect((await looks.save({ project, folder: root }, names, { again })).answer).toContain('Whisk');
    await looks.all({ project, folder: root });
    const saved = await looks.save({ project, folder: root }, (_, all) => add('Flour')(all), { again });
    expect(await looks.follow({ project, folder: root }, saved)).toBe(project.version());
    expect(project.ask(names)).toContain('Flour');
  } finally {
    project.close();
  }
});

test('a command believes another Glopper only about the very cache it has itself, and otherwise looks at everything', async () => {
  const project = new Project('bakery', root, INSTALLED);
  const told = async (version: string) => {
    await looksOf({}, () => Promise.resolve({ version, changes: 0 })).all({ project, folder: root });
    return project.ask(names);
  };
  try {
    await looksOf().all({ project, folder: root });
    const [made, version] = project.version().split('.');
    change(root, add('Yeast'));
    expect(await told(`${made}.${version}`)).not.toContain('Yeast');
    expect(await told(`${made}.${Number(version) + 1}`)).toContain('Yeast');
    change(root, add('Rye'));
    expect(await told(`other.${version}`)).toContain('Rye');
  } finally {
    project.close();
  }
});

test('a change that a program left halfway is undone before anybody sees it', async () => {
  const project = new Project('bakery', root, INSTALLED);
  try {
    const place = 'glopper/tasks/half-hhhhhhhhhh/task.json';
    putHalf(root, place, JSON.stringify(taskNamed('Half')));
    expect([...look(root).files.keys()]).toContain(place);
    await looksOf().all({ project, folder: root });
    expect(project.ask(names)).not.toContain('Half');
    expect([...look(root).files.keys()]).not.toContain(place);
  } finally {
    project.close();
  }
});

test('an event corrected by hand is found by the first look of the Glopper that answers the page, and then by all', async () => {
  const project = new Project('bakery', root, INSTALLED);
  const first = (looks: ReturnType<typeof looksOf>) => looks.all({ project, folder: root }, { tell: () => {} });
  try {
    const id = change(root, (all) => {
      const { place } = add('Sugar')(all);
      return all.happened('tasks', place, { what: 'commented', text: 'Salty' });
    });
    await first(looksOf());
    await first(looksOf({ isThorough: true }));
    for (const event of [...look(root).files.keys()].filter((place) => place.includes(id)))
      put(root, event, JSON.stringify({ format: 1, what: 'commented', text: 'Sweetened' }));
    await first(looksOf());
    expect(project.ask(says)).toContain('salty');
    await first(looksOf({ isThorough: true }));
    expect(project.ask(says)).toContain('sweetened');
    await first(looksOf());
    expect(project.ask(says)).toContain('sweetened');
  } finally {
    project.close();
  }
});
