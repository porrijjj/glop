import { expect, test } from 'vitest';
import says from './extension.json' with { type: 'json' };
import { LANGUAGES } from './page/languages.ts';
import { readJson } from './page/read-json.ts';
import { readTable } from './page/read-table.ts';

const shown = (text: string) =>
  readJson(text).lines.map(
    ({ depth, pieces, number }) => `${number} ${'  '.repeat(depth)}${pieces.map(([words]) => words).join('')}`,
  );

interface Says {
  readonly id: string;
  readonly endings: Readonly<Record<string, { readonly media_type?: string }>>;
}

test('code of every ending that is code has a language, and is sent as text', () => {
  const all: readonly Says[] = says.file_types;
  const code = all.filter(({ id }) => id === 'code').flatMap(({ endings }) => Object.entries(endings));
  expect(code.map(([ending]) => ending).toSorted()).toEqual(LANGUAGES.flatMap(({ endings }) => endings).toSorted());
  expect(new Set(code.map(([, one]) => one.media_type))).toEqual(new Set(['text/plain; charset=utf-8']));
});

test('JSON stands in lines, as it is written and with the lines it has in the file', () => {
  expect(shown('{"size":[1.0, 2e3,-0],\n"a":{}, "a": [[1],[ ]], "say":"\\u00e9 \\"x\\""}')).toEqual([
    '1 {',
    '1   "size": [1.0, 2e3, -0],',
    '2   "a": {},',
    '2   "a": [',
    '2     [1],',
    '2     []',
    '2   ],',
    '2   "say": "\\u00e9 \\"x\\""',
    '2 }',
  ]);
  const deep = 100_000;
  expect(readJson('['.repeat(deep) + ']'.repeat(deep)).mistake).toBeUndefined();
});

test.each([
  ['{\n"a": 1\n"b": 2}', 2, 'a comma or } is missing'],
  ['[\n1,\n]', 2, 'there is an extra comma at the end'],
  ['{\n"a": 1,\nb: 2}', 3, 'a name in quotes is missing'],
  ['{\n"a": \n}', 3, 'a value is missing'],
  ['[\n"C:\\places"]', 2, 'text in quotes is missing its closing quote, or has a misplaced \\'],
  ['[1,\n01]', 2, 'a value is missing'],
  ['{}\n{}', 2, 'there is extra content after the end'],
  ['[1, [2]\n\n', 1, 'a comma or ] is missing'],
  ['', 1, 'a value is missing'],
])('JSON says where its mistake is: %j', (text, number, what) => {
  expect(readJson(text).mistake).toMatchObject({ number, says: what });
});

test('a table is read, whatever stands between its columns', () => {
  const rows = [
    ['name', 'size', 'note'],
    ['pier', '1,5', 'a "long", wet one\nby the sea'],
    ['boat', '2,5', ''],
  ];
  for (const between of [',', ';', '\t', '|'])
    expect(
      readTable(rows.map((row) => row.map((words) => `"${words.replaceAll('"', '""')}"`).join(between)).join('\r\n')),
    ).toEqual(rows);
  expect(readTable('name;size\npier;1,5\n\nboat;2,5;more\n')).toEqual([
    ['name', 'size'],
    ['pier', '1,5'],
    ['boat', '2,5', 'more'],
  ]);
  expect(readTable('')).toEqual([]);
});
