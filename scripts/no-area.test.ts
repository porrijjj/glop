/** Glopper knows no area. What they make has no word in it, and only the types of files are its own. */
import { type Dirent, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const ROOT = join(import.meta.dirname, '..');
const FOLDERS = [
  'src/calls',
  'docs',
  'src/ways',
  'src/backend/cache',
  'src/backend/calls',
  'src/backend/extensions',
  'src/backend/files',
  'src/backend/rules',
];
const WORDS = /mesh|music|vfx|texture|rigging/iu;

const isText = (one: Dirent) => one.isFile() && !one.name.endsWith('.webp');

test('nothing in Glopper names what only an area knows', () => {
  const files = FOLDERS.flatMap((folder) =>
    readdirSync(join(ROOT, folder), { recursive: true, withFileTypes: true })
      .filter(isText)
      .map((one) => join(one.parentPath, one.name)),
  );
  expect(files.length).toBeGreaterThan(300);
  const found = [...files, join(ROOT, 'src/glossary.json'), join(ROOT, 'README.md')].filter((file) =>
    WORDS.test(readFileSync(file, 'utf8')),
  );
  expect(found).toEqual([]);
});
