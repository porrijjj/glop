import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { z } from 'zod';
import { extensionIn } from '#backend/files/extension.ts';

const said = readFileSync(new URL('../../../docs/guides/extending.md', import.meta.url), 'utf8');
const [smallest = '', ...later] = Array.from(said.matchAll(/^```json\n([^]*?)^```$/gmu), ([, text = '']) => text);
/** The other blocks are for a project. */
const fields = later.filter((text) => text.startsWith('"'));
const read = (text: string) => z.record(z.string(), z.unknown()).parse(JSON.parse(text));

test('Glopper takes the extension in its guide, as it is at first and with all that comes later', () => {
  const whole = Object.fromEntries(
    [smallest, ...fields.map((text) => `{${text}}`)].flatMap((text) => Object.entries(read(text))),
  );
  expect(extensionIn('flags', 'flags', smallest)).toMatchObject({ why: undefined, problems: [] });
  expect(extensionIn('flags', 'flags', JSON.stringify(whole))).toMatchObject({
    why: undefined,
    problems: [],
    forAssets: { tools: [{ id: 'stripes', types: ['banner'] }], tags: [{ types: ['banner'] }, { types: ['banner'] }] },
  });
});
