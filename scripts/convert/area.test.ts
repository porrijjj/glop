import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { AREA, EXTENSION } from '#backend/cache/sample-area.ts';
import { extensionIn } from '#backend/files/extension.ts';
import { newProject, put, remove } from '#backend/files/sample.ts';
import { convertArea } from './area.ts';

test('an area becomes an extension with the icon that its page had', async () => {
  const root = newProject();
  const { icon: _, ...old } = AREA;
  const tools = [{ ...AREA.tools[0], run: undefined, script: 'tools/mixer.py' }];
  put(root, 'area.json', JSON.stringify({ format: 3, ...old, tools }));
  put(root, 'SKILL.md', '---\nname: cakes\ndescription: Bake cakes.\n---\n');
  put(root, 'dashboard/layout.json', '{ "format": 1, "pages": [{ "id": "own", "name": "Own", "icon": "play" }] }');
  await convertArea(join(root, 'area.json'));
  const made = readFileSync(join(root, 'extension.json'), 'utf8');
  remove(root);
  const { area, why, problems } = extensionIn('cakes', root, made);
  expect({ why, problems }).toEqual({ why: undefined, problems: [] });
  expect(area).toMatchObject({ icon: 'play', stages: EXTENSION.area?.stages });
  expect(area?.tools[0]?.run).toContain('./tools/mixer.py');
  expect(made).toContain('Bake cakes.');
});
