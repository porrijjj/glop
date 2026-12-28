// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { open, type Options } from './open.ts';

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
