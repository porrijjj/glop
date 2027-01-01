// @vitest-environment happy-dom
import { EditorState } from 'prosemirror-state';
import { expect, test } from 'vitest';
import { read } from './read.ts';
import { lostIn, Sample } from './sample.ts';
import { asWords, schema } from './schema.ts';
import { write } from './write.ts';

/** Everything somebody or an agent can have written, also what the box has no look for. */
const BLOCKS = [
  'One line\nand the next',
  'It is **bold**, *leaning*, _too_, __so__ and ~~gone~~',
  'Use `a` and ``b`c`` here',
  '```js\nlet a = 1;\n```',
  '~~~\nplain\n\n~~~',
  '* one\n* two',
  '- one\n\n- two\n\n  more of it',
  '1) one\n   - in\n   - it\n2) two',
  '- [ ] one\n- [x] two',
  '| a | b |\n| - | -: |\n| 1 | 2 |',
  '# Title #',
  'Title\n=====',
  'Before <b>x</b> <!-- note -->',
  '<details>\n<summary>More</summary>\n</details>',
  '[a](https://a.example "t") https://b.example <https://c.example> [d](docs/d.md#e)',
  '[a](glopper://saltport/hook-b2ftttcx97) glopper://saltport/hook-b2ftttcx97',
  '![shot](files/a.png)',
  '> said\n> so\n>\n> - one',
  '```files\na.png\n[b](b.png)\n```',
  '***',
  String.raw`a_b_c 2 * 3 * 4 [x] #1 <3 \*no\* &amp; &copy;`,
  'one  \ntwo\\\nthree',
  '[a][1]',
  '[1]: https://a.example',
  '    indented',
];

/** Types a word at the end of a block, or at its start. */
function typed(text: string, at: number, word = ' more') {
  const state = EditorState.create({ doc: read(text) });
  let end = 0;
  state.doc.forEach((block, before, i) => {
    if (i === at) end = before + block.nodeSize - 1;
  });
  while (!state.doc.resolve(end).parent.isTextblock) end -= 1;
  return write(state.tr.insertText(word, end).doc);
}

const GAPS = ['\n\n', '\n\n\n\n', '\n\n \n'];
const gapAfter = (i: number) => GAPS[i % GAPS.length] ?? '';

test('what nobody touches is saved exactly as it was, whatever else changes', () => {
  const text = `${BLOCKS.map((block, i) => block + gapAfter(i)).join('')}The end`;
  expect(write(read(text))).toBe(text);
  const { childCount } = read(text);
  for (const at of Array.from({ length: childCount }, (_, i) => i)) {
    const now = typed(text, at);
    const others = BLOCKS.filter((block) => !now.includes(block));
    expect(others.length).toBeLessThanOrEqual(1);
  }
});

/** Without which signs were written so that they are only signs. */
const says = (text: string) => JSON.stringify(read(text).children.map((block): unknown => asWords(block).toJSON()));
test.each(BLOCKS)('%j still says the same once something is added to it', (block) => {
  const now = typed(block, 0, 'X');
  expect(says(now.replace('X', ''))).toBe(says(write(read(block))));
});

test('what starts with room is never taken into the list before it', () => {
  const now = typed('  - inner\n\n   out\n\n    code', 0);
  expect(read(now).children.map(({ type }) => type.name)).toEqual(['bullets', 'paragraph', 'lines']);
});

const paragraph = (text: string) =>
  schema.nodes.doc.create(null, schema.nodes.paragraph.create(null, schema.text(text)));

test.each([
  '2 * 3 * 4',
  'snake_case_name',
  'a*b*c',
  '- no list',
  '1. no list',
  '# no title',
  '`',
  '[a](b)',
  '<b>',
  '---',
])('%j that somebody typed as words is still that', (text) => {
  expect(read(write(paragraph(text))).textContent).toBe(text);
});

test('what somebody sees in the box is what is saved, whatever they wrote', () => {
  const lost = Array.from({ length: 4000 }, (_, i) => new Sample(i + 1).doc()).map((doc) => {
    const text = write(doc);
    return { text, lost: lostIn(doc, read(text)) };
  });
  expect(lost.filter((one) => one.lost.length > 0)).toEqual([]);
});
