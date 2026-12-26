import { expect, test } from 'vitest';
import { formats } from './formats.ts';

test('the types of saved files are those of the schemas', async () => {
  await expect(await formats()).toMatchFileSnapshot('../src/backend/rules/formats.ts');
});
