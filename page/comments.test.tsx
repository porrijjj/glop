// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest';
import { madeUp } from '#page/made-up/answers.ts';
import { soon } from '#page/made-up/soon.ts';
import { start } from '#page/made-up/start.ts';
import { openPage } from './open.tsx';

/** Loads the page anew at a record. Gives back how to close it. */
function open(calls: string) {
  dispatchEvent(new StorageEvent('storage')); // only what the browser saved is still there
  location.hash = '#/tasks/all?over=record/tall-lantern';
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  return openPage(page, calls);
}

const box = () => document.querySelector<HTMLTextAreaElement>('dialog textarea');
/** React only hears of a value that the browser itself has set. */
function write(text: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(box(), text);
  box()?.dispatchEvent(new Event('input', { bubbles: true }));
}
const enter = () => box()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

test('a comment has the ID it had when only the answer was lost, also after the page is loaded again', async () => {
  onTestFinished(() => {
    sessionStorage.clear();
    dispatchEvent(new StorageEvent('storage')); // so the page lets go of what it held of it
  });
  const { answers } = madeUp(10);
  const { port, calls, end } = await start(answers);
  const ids: unknown[] = [];
  const { comment } = answers;
  answers.comment = (question) => {
    ids.push(question.id);
    end();
    return comment(question);
  };
  const close = open(calls);
  await soon(() => expect(box()).not.toBeNull());
  write('Hang it higher.');
  enter();
  await soon(() => expect(document.body.textContent).toContain('glop didn’t answer. It is safe to try again.'));
  close();

  answers.comment = (question) => {
    ids.push(question.id);
    return comment(question);
  };
  onTestFinished((await start(answers, port)).end);
  onTestFinished(open(calls));
  await soon(() => expect(box()?.value).toBe('Hang it higher.'));
  enter();
  await soon(() => expect(box()?.value).toBe(''));
  write('And turn it.');
  enter();
  await soon(() => expect(ids).toHaveLength(3));
  expect(ids).toEqual([ids[0], ids[0], expect.not.stringContaining(String(ids[0]))]);
});
