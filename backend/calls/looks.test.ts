import { afterAll, expect, test } from 'vitest';
import type { Now } from '#backend/cache/now.ts';
import { Project } from '#backend/cache/project.ts';
import { INSTALLED } from '#backend/cache/sample-area.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import type { Change } from '#backend/files/change.ts';
import { remove, taskNamed } from '#backend/files/sample.ts';
import { look } from '#backend/files/look.ts';
import { change } from '#backend/files/save.ts';
import { Looks } from './looks.ts';

const { root } = new RandomProject(1);
afterAll(() => {
  remove(root);
});
const add = (name: string) => (all: Change) => all.record('tasks', taskNamed(name), { what: 'created', to: 'to-do' });
const names = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();

test('a first look says how far it is, and one that is stopped halfway leaves nothing behind', () => {
  const project = new Project('bakery', root, INSTALLED);
  try {
    const steps = project.lookFirst({ files: look(root), since: project.version() });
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
  const looks = new Looks();
  try {
    await looks.aside(project, root);
    change(root, add('Whisk'));
    expect(looks.save(project, root, names).answer).toContain('Whisk');
    await looks.aside(project, root);
    const saved = looks.save(project, root, (_, all) => add('Flour')(all));
    expect(looks.follow(project, root, saved)).toBe(project.version());
    expect(project.ask(names)).toContain('Flour');
  } finally {
    project.close();
  }
});
