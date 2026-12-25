import { join } from 'node:path';
import { expect, onTestFinished, test } from 'vitest';
import { newProject, put, remove } from '#backend/files/sample.ts';
import { notices } from './licenses.ts';

test('code only ships with the notice of whoever it is from, and when everybody may use it', () => {
  const folder = newProject();
  onTestFinished(() => {
    remove(folder);
  });
  const add = (name: string, license: string, notice: Record<string, string>) => {
    const all = { 'package.json': JSON.stringify({ name, version: '1.0.0', license }), 'code.js': '', ...notice };
    for (const [file, text] of Object.entries(all)) put(folder, `node_modules/${name}/${file}`, text);
    return join(folder, 'node_modules', name, 'code.js');
  };
  const rope = add('rope', 'MIT', { LICENSE: 'By Ann', 'code.js': '/*! Knots, copyright Theo */' });
  expect(notices([rope, join(folder, 'own.ts')])).toMatch(/rope 1\.0\.0 \(MIT\)\n=+\n\nBy Ann\n\n.*copyright Theo/u);
  const wrong = [add('sail', 'MIT', {}), add('@deck/mast', 'GPL-3.0', { COPYING: 'By Mira' })];
  const decoder = join(add('three', 'MIT', { LICENSE: 'By all' }), '../examples/jsm/libs/new.js');
  expect(() => notices([rope, ...wrong, decoder])).toThrow(
    /:\n@deck\/mast 1\.0\.0 has the license GPL-3\.0\nexamples\/jsm\/libs\/new\.js, in three 1\.0\.0 has no notice\nsail 1\.0\.0 has no notice$/u,
  );
});
