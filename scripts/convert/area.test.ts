import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { AREA } from '#backend/cache/sample-area.ts';
import { newProject, put, remove } from '#backend/files/sample.ts';
import { convertArea } from './area.ts';

test('an area gets the icon that its page had, and keeps the rest as somebody wrote it', () => {
  const root = newProject();
  const file = join(root, 'area.json');
  const now = `{"icon": "play", ${JSON.stringify({ ...AREA, icon: undefined }).slice(1)}\r\n`;
  put(root, 'area.json', now.replace('"icon": "play"', '"format": 3'));
  put(root, 'dashboard/layout.json', '{ "format": 1, "pages": [{ "id": "own", "name": "Own", "icon": "play" }] }');
  convertArea(file);
  convertArea(file); // which changes nothing any more
  expect(readFileSync(file, 'utf8')).toBe(now);
  remove(root);
});
