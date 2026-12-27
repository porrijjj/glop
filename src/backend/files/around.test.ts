import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { projectAround } from './around.ts';
import { newProject, put, remove } from './sample.ts';

const root = newProject();
afterAll(() => remove(root));

const PROJECT = 'glopper/project.json';
put(root, PROJECT, '{}');
put(root, '.git/worktrees/oven/commondir', '../..\n');
put(root, 'art/lantern/base.txt', '');
put(root, 'copies/oven/.git', `gitdir: ${join(root, '.git/worktrees/oven')}\n`);
put(root, `copies/oven/${PROJECT}`, '{}');
put(root, 'imports/tools/.git', 'gitdir: ../../.git/modules/tools\n');
put(root, `imports/tools/${PROJECT}`, '{}');

test.each([
  ['a folder inside it', 'art/lantern'],
  ['a worktree, whose work everybody should see', 'copies/oven'],
  ['a submodule, which is the work of another project', 'imports/tools/glopper'],
])('from %s it is the project itself', (_, folder) => {
  expect(projectAround(join(root, folder))).toBe(root);
});
