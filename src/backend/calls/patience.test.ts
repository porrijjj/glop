import { expect, test } from 'vitest';
import { shared } from './patience.ts';

test('all who ask while an answer is on its way share the next one, and nobody gets one that was asked for before', async () => {
  const asked: PromiseWithResolvers<string>[] = [];
  const share = shared<string>();
  const [bakery, cafe] = [{}, {}];
  const ask = (about: object) =>
    share(about, () => {
      const one = Promise.withResolvers<string>();
      asked.push(one);
      return one.promise;
    });
  const [first, second, third] = [ask(bakery), ask(bakery), ask(bakery)];
  const other = ask(cafe); // which nobody has to wait for
  expect(asked).toHaveLength(2);
  asked[1]?.resolve('cafe');
  expect(await other).toBe('cafe');
  asked[0]?.reject(new Error('Busy'));
  await expect(first).rejects.toThrow('Busy');
  await expect.poll(() => asked.length).toBe(3);
  const late = ask(bakery);
  asked[2]?.resolve('for two');
  expect(await Promise.all([second, third])).toEqual(['for two', 'for two']);
  await expect.poll(() => asked.length).toBe(4);
  asked[3]?.resolve('for the late one');
  expect(await late).toBe('for the late one');
  void ask(bakery);
  expect(asked).toHaveLength(5); // at once, since nobody else asks any more
});
