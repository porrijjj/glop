import { expect, test } from 'vitest';
import type { Now } from '#backend/cache/now.ts';
import { Project } from '#backend/cache/project.ts';
import { INSTALLED } from '#backend/cache/sample-area.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import type { Change } from '#backend/files/change.ts';
import { remove, taskNamed } from '#backend/files/sample.ts';
import { change } from '#backend/files/save.ts';
import { Looks } from './looks.ts';

const { root } = new RandomProject(1);
const add = (name: string) => (all: Change) => all.record('tasks', taskNamed(name), { what: 'created', to: 'to-do' });
const names = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();

test('a change knows what another program saved right before it, and what it saved itself shows at once', async () => {
  const project = new Project('bakery', root, INSTALLED);
  const looks = new Looks();
  try {
    await looks.aside(project, root);
    change(root, add('Whisk'));
    expect(looks.change(project, root, names).answer).toContain('Whisk');
    await looks.aside(project, root);
    looks.change(project, root, (_, all) => add('Flour')(all));
    expect(project.ask(names)).toContain('Flour');
  } finally {
    project.close();
    remove(root);
  }
});
