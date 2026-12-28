// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { open, type Options } from './open.ts';
import { read } from './read.ts';

function box(value = '') {
  const place = document.createElement('div');
  document.body.replaceChildren(place);
  const options: Options = {
    label: 'Write a comment',
    value,
    locked: false,
    onChange: vi.fn<Options['onChange']>(),
    onSend: vi.fn<Options['onSend']>(),
    onEscape: undefined,
    onLink: vi.fn<Options['onLink']>(),
    onNow: vi.fn<Options['onNow']>(),
  };
  const editor = open(place, options);
  onTestFinished(editor.close);
  const field = place.querySelector('[role=textbox]');
  const press = (key: string, more: KeyboardEventInit = {}) =>
    field?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }));
  return { options, editor, field, press };
}
const goOn = { shiftKey: true };

test('Enter that ends a word being composed never sends', () => {
  const { options, press } = box('日');
  press('Enter', { isComposing: true });
  expect(options.onSend).not.toHaveBeenCalled();
});

test('Enter sends in a list and in code too, and with Shift it goes on there', () => {
  const { options, editor, press } = box('- one');
  press('Enter');
  expect(options.onSend).toHaveBeenCalledOnce();
  press('Enter', goOn);
  editor.insert('two');
  expect(options.onChange).toHaveBeenLastCalledWith('- one\n- two');
  press('Enter', goOn);
  press('Enter', goOn);
  editor.insert('out');
  expect(options.onChange).toHaveBeenLastCalledWith('- one\n- two\n\nout');
});

test('words from another window take the place of what is there, and are not given back', () => {
  const { options, editor, field } = box('from here');
  editor.update({ ...options, value: 'from **there**' });
  expect(field?.textContent).toBe('from there');
  expect(options.onChange).not.toHaveBeenCalled();
});

const row = (...cells: string[]) => `<tr>${cells.join('')}</tr>`;
const CODE = 'def f():\n    return 1';
/** Each block, and what a reader sees in it. */
test.each([
  [{ text: String.raw`C:\work\.git, src/__init__.py` }, { paragraph: String.raw`C:\work\.git, src/__init__.py` }],
  [{ text: '---\na: 1\n\n\n| a |\n| - |' }, { paragraph: '---\na: 1\n\n\n| a |\n| - |' }],
  [{ text: `${CODE.replace('\n', '\r\n')}\r\n` }, { lines: CODE }],
  [{ html: '<p style="white-space: pre">def <b>f</b>():<br>    return 1</p>' }, { lines: CODE }],
  [
    {
      html: '<ol style="white-space: pre-wrap"><li>a</li><li>Run:<div>if b:\n  c</div></li><li>if b:\n  c</li></ol><h2>T</h2>',
    }, // of a chat
    { numbers: 'aRun:if b:\n  cif b:\n  c', heading: 'T' },
  ],
  [
    { html: '<div style="white-space: pre">def f():</div><div style="white-space: pre">    return 1</div>' }, // some lines of a page
    { lines: CODE },
  ],
  [
    { html: `<ul><li>a</li><li><pre><div>python</div><code>${CODE}\n</code></pre></li></ul>` }, // with a header
    { bullets: `apython\n${CODE}` },
  ],
  [
    { html: `<table>${row('<th>A', '<th>B')}${row('<td rowspan=2>1', '<td>2')}${row('<td>3')}</table>` },
    { other: '| A | B |\n| - | - |\n| 1 | 2 |\n|  | 3 |' },
  ],
  [
    {
      html: `<table data-pm-slice="1 1 []">${row('<th><p>A</p>', '<th><p>B</p>')}${row('<td><p>1</p>', '<td><p>2</p>')}</table>`,
    }, // of another editor
    { other: '| A | B |\n| - | - |\n| 1 | 2 |' },
  ],
])('%j is pasted letter for letter', (pasted, says) => {
  const { options, editor } = box();
  editor.paste({ html: '', text: '', ...pasted });
  const saved = String(vi.mocked(options.onChange).mock.lastCall);
  const { children } = read(saved);
  const seen = children.map((one) => [one.type.name, one.textBetween(0, one.content.size, '', '\n')]);
  expect(Object.fromEntries(seen)).toEqual(says);
});

test('pasted words keep their look and where they lead, also over several lines', () => {
  const { options, editor } = box();
  editor.paste({
    html: '<b style="white-space: pre-wrap">a\nb</b> <a href="https://c.example" style="white-space: pre-wrap">c\nd</a>',
    text: '',
  });
  expect(options.onChange).toHaveBeenLastCalledWith('**a**  \n**b** [c](https://c.example)  \n[d](https://c.example)');
});

test('a table that somebody types stays one around what they paste', () => {
  const { options, editor, press } = box();
  editor.insert('| a | b |');
  press('Enter', goOn);
  editor.insert('| - | - |');
  press('Enter', goOn);
  editor.insert('| ');
  editor.paste({ html: '', text: '*x*|y' });
  editor.insert(' | 2 |');
  expect(options.onChange).toHaveBeenLastCalledWith(String.raw`| a | b |  
| - | - |  
| \*x\*\|y | 2 |`);
});
