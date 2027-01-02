import { expect, test } from 'vitest';
import says from './extension.json' with { type: 'json' };
import html from './html.ts';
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
  const code = all.filter(({ id }) => ['code', 'html'].includes(id)).flatMap(({ endings }) => Object.entries(endings));
  expect(code.map(([ending]) => ending).toSorted()).toEqual(LANGUAGES.flatMap(({ endings }) => endings).toSorted());
  expect(new Set(code.map(([, one]) => one.media_type))).toEqual(new Set(['text/plain; charset=utf-8']));
});

test('an HTML file has its title, the files its tags load, the picture and the icons that came with it in small, and none from a website', () => {
  const page = Buffer.from(`<title>Harbor level</title><meta property="og:image" content="/art/cover.png">
    <meta name="twitter:image" content="https://site.example/cover.png">
    <link rel="stylesheet" href="look.css?v=2"><link rel="next" href="two.html"><img src='art/my boat.png'>
    <script src="/app.js"></script><script>say('<img src="no.png">')</script><img src="https://site.example/a.png">
    <link rel="icon" href="data:image/svg+xml,%3Csvg/%3E"><link rel="icon" sizes="32x32" href="./icon.png">`);
  const read = (from: number, length: number) => page.subarray(from, from + length);
  expect(html.measure({ size: page.length, read })).toEqual({
    title: 'Harbor level',
    loads: ['look.css', 'art/my%20boat.png', 'app.js', 'icon.png'],
    pictures: ['art/cover.png'],
    icons: ['icon.png', 'data:image/svg+xml,%3Csvg/%3E', 'favicon.ico'],
  });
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
  ['{\n"a": 1\n"b": 2}', 2, 'expected , or }'],
  ['[\n1,\n]', 2, 'trailing commas are not allowed'],
  ['{\n"a": 1,\nb: 2}', 3, 'expected a quoted property name'],
  ['{\n"a": \n}', 3, 'expected a value'],
  ['[\n"C:\\places"]', 2, 'unterminated string or invalid escape sequence'],
  ['[1,\n01]', 2, 'expected a value'],
  ['{}\n{}', 2, 'unexpected trailing content'],
  ['[1, [2]\n\n', 1, 'expected , or ]'],
  ['', 1, 'expected a value'],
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
