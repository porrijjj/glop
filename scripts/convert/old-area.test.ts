import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { EXTENSION } from '#backend/cache/sample-extension.ts';
import { extensionIn } from '#backend/files/extension.ts';
import { newProject, put, remove } from '#backend/files/sample.ts';
import { convertArea, rightArea } from './old-area.ts';

test('an area becomes an extension, and its page keeps its icon', async () => {
  const root = newProject();
  const { id, name, stages, tags, validations, asset_types: all } = EXTENSION;
  const tools = [{ ...EXTENSION.tools[0], run: undefined, script: 'tools/mixer.py' }];
  const types = [{ id: 'cake', name: 'Cake', about: 'Round.', stages: ['bake', 'pack'], optional: ['pack'] }];
  const approval = { by: ['person'], open_results: 'block' };
  const old = { format: 3, id, name, approval, types, stages, tags, validations, tools };
  put(root, 'area.json', JSON.stringify(old));
  put(root, 'SKILL.md', '---\nname: cakes\ndescription: Bake cakes.\n---\n');
  put(root, 'dashboard/layout.json', '{ "format": 1, "pages": [{ "id": "own", "name": "Own", "icon": "play" }] }');
  const { icon } = rightArea(join(root, 'area.json'));
  await convertArea(join(root, 'area.json'));
  const made = readFileSync(join(root, 'extension.json'), 'utf8');
  remove(root);
  const { forAssets, why, problems } = extensionIn('cakes', root, made);
  expect({ why, problems }).toEqual({ why: undefined, problems: [] });
  expect(icon).toBe('play');
  expect(forAssets).toMatchObject({ stages, asset_types: all });
  expect(forAssets?.tools[0]?.run).toContain('./tools/mixer.py');
  expect(made).toContain('Bake cakes.');
});
