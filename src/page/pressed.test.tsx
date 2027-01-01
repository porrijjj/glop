// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { recordId } from '#calls/shapes/ids.ts';
import { does, EXAMPLE, glopperWith, project, Refused } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { THEO } from '#page/testing/you.ts';
import { readPlace } from './data/address.ts';
import { connect } from './data/connect.ts';
import { openPage } from './open.tsx';

// The box with looks is for a real browser
vi.mock('#page/pieces/editor/open.ts', () => Promise.reject(new Error('not here')));

/** This browser lays nothing out, so everything has the same size. */
function layOut() {
  for (const size of ['offsetHeight', 'clientHeight'] as const)
    vi.spyOn(HTMLElement.prototype, size, 'get').mockReturnValue(1000);
  onTestFinished(() => void vi.restoreAllMocks());
}

/** Each is said until somebody closes it, also in the next test. */
function closeToasts(page: Element) {
  for (const button of page.querySelectorAll<HTMLElement>('.toast button')) button.click();
}

/** A page with a question for whoever uses it, and all that its options have shown, one after the other. */
async function asked() {
  const glopper = await glopperWith();
  onTestFinished(glopper.close);
  const { calls, port, end } = await glopper.start();
  onTestFinished(end);
  const { client, close } = connect(calls);
  onTestFinished(() => void close());
  const by = recordId.parse(THEO);
  const name = recordId.parse(EXAMPLE.lanterns);
  const question = { project, by, name, text: 'Higher?', options: ['Yes', 'No'], for: [by] };
  const { comment } = await client.comment.mutate(question);
  layOut();
  location.hash = `#/tasks/all?over=record/${name}`;
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  onTestFinished(openPage(page, calls));
  onTestFinished(() => closeToasts(page));
  const options = () => [...page.querySelectorAll<HTMLButtonElement>('[aria-label="Answer options"] button')];
  await soon(() => expect(options().map((one) => one.textContent)).toEqual(['Yes', 'No', 'Other…']));
  const toasts = () => [...page.querySelectorAll('.toast')].map(({ textContent }) => textContent);
  const shown = [''];
  const said: string[] = [];
  const watching = new MutationObserver(() => {
    const now = options().filter((one) => one.getAttribute('aria-pressed') === 'true');
    const all = now.map(({ textContent }) => textContent).join();
    shown.push(...[all].filter((one) => one !== shown.at(-1)));
    said.push(...toasts().filter((one) => !said.includes(one)));
  });
  watching.observe(page, { attributes: true, subtree: true, childList: true });
  onTestFinished(() => watching.disconnect());
  return {
    shown,
    end,
    /** Glopper is there again, until whoever wants that ends it. */
    back: () => glopper.start(port),
    comment: comment.id,
    press: (text: string) =>
      options()
        .find((one) => one.textContent.startsWith(text))
        ?.click(),
    toasts,
    /** What any toast has said until now. */
    said,
    awaits: () => page.textContent.includes('Awaiting'),
    /** Where the record leads that a toast is about. */
    leads: () => [...page.querySelectorAll<HTMLAnchorElement>('.toast a')].map(({ hash }) => readPlace(hash).over),
  };
}

/** With the picture of Theo. */
const [YES, NO] = ['YesTH', 'NoTH'];
const NOT_SAVED = 'Your answer could not be updatedPlace lanterns along the pierThe disk is full.';

test('what you press shows at once, the last one stays, and it goes back when it cannot be saved', async () => {
  const { answer } = does;
  const saved: string[] = [];
  let goesOn = Promise.withResolvers<void>();
  const answering = vi.spyOn(does, 'answer').mockImplementation(async (here, takes) => {
    await goesOn.promise;
    const given = await answer(here, takes);
    saved.push(takes.option);
    return given;
  });
  const { shown, press, toasts, leads, comment } = await asked();

  press('Yes');
  await soon(() => expect(shown).toEqual(['', YES]));
  press('No');
  await soon(() => expect(shown).toEqual(['', YES, NO]));
  expect(saved).toEqual([]);
  goesOn.resolve();
  await soon(() => expect(saved).toEqual(['Yes', 'No']));

  goesOn = Promise.withResolvers();
  answering.mockImplementationOnce(async () => {
    await goesOn.promise;
    throw new Refused('The disk is full.');
  });
  press('Yes');
  await soon(() => expect(shown).toEqual(['', YES, NO, YES]));
  goesOn.resolve();
  await soon(() => expect(toasts()).toEqual([NOT_SAVED]));
  expect(leads()).toMatchObject([[{ kind: 'record', record: EXAMPLE.lanterns, at: comment }]]);
  await soon(() => expect(shown).toEqual(['', YES, NO, YES, NO])); // the toast can be there first
});

test.each([
  { fails: 'first', at: 0, ends: NO, says: [] },
  { fails: 'second', at: 1, ends: YES, says: [NOT_SAVED] },
])('when only the $fails of two quick presses fails, it ends at what is saved', async ({ at, ends, says }) => {
  const { answer } = does;
  const goesOn = Promise.withResolvers<void>();
  const answering = vi.spyOn(does, 'answer');
  for (const one of [answer, answer].with(at, () => Promise.reject(new Refused('The disk is full.'))))
    answering.mockImplementationOnce(async (here, takes) => {
      await goesOn.promise;
      return one(here, takes);
    });
  const { shown, press, said, awaits } = await asked();

  press('Yes');
  press('No');
  await soon(() => expect(shown.at(-1)).toBe(NO));
  await soon(() => expect(answering).toHaveBeenCalledTimes(2));
  goesOn.resolve();
  // It awaits an answer until the one that is saved is read again. All at once, so a failure also says what the toasts said
  await soon(() => expect([awaits(), shown.at(-1), said]).toEqual([false, ends, says]));
});

test('a saved answer whose connection broke before the page heard of it is not taken back, and undoes no later one', async () => {
  const { answer } = does;
  const sent: string[] = [];
  const answering = vi.spyOn(does, 'answer').mockImplementation((here, takes) => {
    sent.push(takes.option);
    return answer(here, takes);
  });
  const { shown, press, said, awaits, end, back } = await asked();
  /** Saves the next one, and then nobody is left to hear of it. */
  const cutOff = (ends: () => void) => {
    const { promise, resolve } = Promise.withResolvers<void>();
    answering.mockImplementationOnce(async (here, takes) => {
      await answer(here, takes);
      ends();
      resolve();
      return new Promise(() => {});
    });
    return promise;
  };

  const first = cutOff(end);
  press('Yes');
  await first;
  const again = await back();
  onTestFinished(again.end);
  await soon(() => expect(sent).toEqual(['Yes']));
  await soon(() => expect(awaits()).toBe(false));
  expect([shown, said]).toEqual([['', YES], []]);

  const second = cutOff(again.end);
  press('No');
  await second;
  press('Yes');
  onTestFinished((await back()).end);
  await soon(() => expect(sent).toEqual(['Yes', 'Yes']));
  await soon(() => expect([shown, said]).toEqual([['', YES, NO, YES], []]));
});
