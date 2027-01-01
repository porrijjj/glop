import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { PROMISED } from './promised-names.ts';

const style = globSync(['style.css', 'styles/*.css'], { cwd: import.meta.dirname })
  .map((file) => readFileSync(join(import.meta.dirname, file), 'utf8'))
  .join('\n');
const setIn = (text: string) => new Set(Array.from(text.matchAll(/(--[\w-]+):/gu), ([, name = '']) => name));
const usedIn = (text: string) => Array.from(text.matchAll(/var\((--[\w-]+)/gu), ([, name = '']) => name);

test('our own extensions use only the names that every extension is promised', () => {
  const ours = setIn(style);
  const folder = join(import.meta.dirname, '../../extensions');
  // Look dev shows every name there is
  const files = globSync('*/page/*.css', { cwd: folder }).filter((file) => !file.startsWith('look-dev'));
  const others = files.flatMap((file) => {
    const text = readFileSync(join(folder, file), 'utf8');
    const free = new Set([...PROMISED, ...setIn(text)]);
    return usedIn(text)
      .filter((name) => ours.has(name))
      .filter((name) => !free.has(name))
      .map((name) => `${file}: ${name}`);
  });
  expect(files.length).toBeGreaterThan(0);
  expect(others).toEqual([]);
});

test('every promised name is there', () => {
  const known = new Set([...setIn(style), '--wide', '--high']); // those two are set where the size is known
  expect(PROMISED.filter((name) => !known.has(name))).toEqual([]);
});
