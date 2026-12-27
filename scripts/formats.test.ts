import { expect, test } from 'vitest';
import { formats } from './formats.ts';

test('the types the rules take are those of the schemas', async () => {
  await expect(await formats()).toMatchFileSnapshot('../src/backend/rules/formats.ts');
});
