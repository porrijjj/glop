/**
 * Glopper knows none of the types that extensions add, also not those it ships with, so what it does is the same for every
 * type. Their names come from the extensions, and a new one is covered by itself. The glossary holds our words on purpose, and
 * tests may use them.
 */
import { type Dirent, globSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const ROOT = join(import.meta.dirname, '..');
const FOR_TESTS = /\.test\.|[\\/](?:sample|testing[\\/])|glossary\.json$/u;
/** Words with another meaning, and what a new project starts with, which anybody can take out again. */
const FINE: Readonly<Record<string, string>> = {
  'src/page/vite.config.ts': 'assetsDir',
  'src/backend/files/begin.ts': "id: 'tasks'",
};

interface Named {
  readonly id: string;
  readonly name: string;
  readonly many?: string;
  readonly subtype?: { readonly id: string };
}
interface Added {
  readonly types?: readonly Named[];
  readonly properties?: readonly Named[];
}

const extensions = globSync('extensions/*/extension.json', { cwd: ROOT }).map(
  (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8')) as Added,
);
const types = extensions.flatMap((one) => one.types ?? []);
const properties = [...extensions.flatMap((one) => one.properties ?? []), ...types.flatMap((one) => one.subtype ?? [])];

/** "newTask", "new-task" and "New task" are the same words. */
const plain = (text: string) => text.replaceAll(/(?<=[a-z])(?=[A-Z])|[-_]/gu, ' ').toLowerCase();
const named = types.flatMap(({ id, name, many }) => [id, name, many ?? name].map(plain));
const TYPES = new RegExp(`\\b(?:${named.join('|')})\\b`, 'u');
/** Those are often plain words, such as "tags", so only an ID in quotes counts. */
const PROPERTIES = new RegExp(`(['"\`])(?:[\\w-]+/)?(?:${properties.map(({ id }) => id).join('|')})\\1`, 'u');

const namesType = (line: string) => TYPES.test(plain(line)) || PROPERTIES.test(line);
/** Each line of a file that names one. */
const namesIn = (file: string) =>
  readFileSync(join(ROOT, file), 'utf8')
    .replace(FINE[file] ?? '', '')
    .split('\n')
    .flatMap((line, at) => (namesType(line) ? [`${file}:${at + 1}`] : []));

const isOurs = (one: Dirent) => one.isFile() && !FOR_TESTS.test(join(one.parentPath, one.name));

test('nothing in Glopper names a type or a property that an extension adds', () => {
  const files = readdirSync(join(ROOT, 'src'), { recursive: true, withFileTypes: true })
    .filter(isOurs)
    .map((one) =>
      join(one.parentPath, one.name)
        .slice(ROOT.length + 1)
        .replaceAll('\\', '/'),
    );
  expect(files.length).toBeGreaterThan(600);
  expect(types.length).toBeGreaterThan(2);
  const found = files.flatMap(namesIn);
  expect(found).toEqual([]);
});
