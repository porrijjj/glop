// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { does, EXAMPLE, glopperWith } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { openPage } from './open.tsx';

// The box with looks is for a real browser
vi.mock('#page/pieces/editor/open.ts', () => Promise.reject(new Error('not here')));

/** A window with a record in a popup, beside whatever other windows there are. Gives the box for a new comment. */
function open(calls: string) {
  location.hash = `#/tasks/all?over=record/${EXAMPLE.lanterns}`;
  const page = document.createElement('div');
  document.body.append(page);
  onTestFinished(openPage(page, calls));
  return () => page.querySelector<HTMLTextAreaElement>('dialog textarea');
}
type Box = ReturnType<typeof open>;

/** React only hears of a value that the browser itself has set. */
function write(box: Box, text: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(box(), text);
  box()?.dispatchEvent(new Event('input', { bubbles: true }));
}
const enter = (box: Box) => box()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
const says = (...boxes: readonly Box[]) => boxes.map((box) => box()?.value);

/** What is wrong with what was sent from there. */
const wrong = (box: Box) => box()?.parentElement?.parentElement?.querySelector('[role=alert]')?.textContent;

/** Two windows in which the same is written, and all that is saved from there. */
async function windows(text = 'Hang it higher.') {
  document.body.replaceChildren();
  const glopper = await glopperWith();
  onTestFinished(glopper.close);
  const saved = new Map<string, string | undefined>();
  const { comment } = does;
  const commenting = vi.spyOn(does, 'comment');
  onTestFinished(() => commenting.mockRestore());
  const { port, calls, end } = await glopper.start();
  onTestFinished(end);
  commenting.mockImplementation(async (here, question) => {
    const answer = await comment(here, question);
    saved.set(answer.comment.id, answer.comment.text);
    return answer;
  });
  const [one, other] = [open(calls), open(calls)] as const;
  await soon(() => expect(says(one, other)).toEqual(['', '']));
  write(one, text);
  await soon(() => expect(says(other)).toEqual([text]));
  return {
    one,
    other,
    saved,
    calls,
    end,
    commenting,
    back: async () => onTestFinished((await glopper.start(port)).end),
  };
}

/** Has Glopper keep the later words only once it has the first. It has to be said before that starts. */
function keepFirst(first: string, later: string) {
  const { keepDraft } = does;
  const isThere = Promise.withResolvers<void>();
  const keeping = vi.spyOn(does, 'keepDraft').mockImplementation(async (here, takes) => {
    if (takes.draft?.text === later) await isThere.promise;
    const answer = await keepDraft(here, takes);
    if (takes.draft?.text === first) isThere.resolve();
    return answer;
  });
  onTestFinished(() => keeping.mockRestore());
}

test('a comment that two windows send at once is saved once', async () => {
  const { one, other, saved, commenting } = await windows();
  enter(one);
  enter(other);
  await soon(() => expect(says(one, other)).toEqual(['', '']));
  expect(commenting).toHaveBeenCalledTimes(2);
  expect([...saved.values()]).toEqual(['Hang it higher.']);
});

test('what was saved is in no box any more when nobody heard of it, and what was written since stays', async () => {
  const { one, other, saved, calls, end, commenting, back } = await windows();
  enter(one);
  await soon(() => expect(commenting).toHaveBeenCalled());
  end();
  write(other, 'Hang it higher. And turn it.');
  await back();
  const third = open(calls);
  await soon(() => expect(new Set(says(one, other, third))).toEqual(new Set(['Hang it higher. And turn it.'])));
  await soon(() => expect([...saved.values()]).toEqual(['Hang it higher.']));
});

test('of different words that two windows wrote while Glopper was away, only those that were not sent are left', async () => {
  const { one, other, saved, end, back } = await windows();
  end();
  // Before the page knows, it can still send something to nobody, and then it says so instead of sending it again. What
  // isn't here yet says so at once
  const before = location.hash;
  location.hash = `${before}&over=record/${EXAMPLE.harbor}`;
  await soon(() => {
    for (const { textContent } of document.body.children) expect(textContent).toContain('Connection lost');
  });
  location.hash = before;
  await soon(() => expect(document.body.textContent).not.toContain('Connection lost'));
  write(one, 'From here');
  enter(one);
  write(other, 'From there');
  await back();
  await soon(() => expect([...saved.values()]).toEqual(['From here']));
  await soon(() => expect(says(one, other)).toEqual(['From there', 'From there']));
});

test('a comment that was lost on its way still says so when what another window wrote stands above it', async () => {
  keepFirst('From there', 'From here');
  const { one, other, saved, end, commenting, back } = await windows('');
  commenting.mockImplementationOnce(() => {
    end();
    return new Promise(() => {}); // nobody is left to hear of it
  });
  write(one, 'From here');
  enter(one);
  await soon(() => expect(wrong(one)).toBe('Connection lost. Try again.'));
  write(other, 'From there');
  await back();
  const both = 'From there\n\nFrom here';
  await soon(() => expect(says(one, other)).toEqual([both, both]));
  expect(wrong(one)).toBe('Connection lost. Try again.');
  expect([...saved.values()]).toEqual([]);
});

test('what is sent stays in its box until it is in the log, and only the log can hold it up', async () => {
  const { find, updates } = does;
  vi.spyOn(does, 'updates').mockImplementation(() => new Promise(() => {})); // GitHub says nothing
  const finding = vi.spyOn(does, 'find');
  onTestFinished(() => void Object.assign(does, { find, updates }));
  const { one, other, saved } = await windows();
  const log = Promise.withResolvers<void>();
  finding.mockImplementation(async (...asked) => {
    await log.promise;
    return find(...asked);
  });
  finding.mockClear();
  enter(one);
  await soon(() => expect(says(other)).toEqual([''])); // so Glopper has it, and its draft is gone
  await soon(() => expect(finding).toHaveBeenCalled());
  expect([...saved.values()]).toEqual(['Hang it higher.']);
  expect(says(one)).toEqual(['Hang it higher.']);
  log.resolve();
  await soon(() => expect(says(one)).toEqual(['']));
});
