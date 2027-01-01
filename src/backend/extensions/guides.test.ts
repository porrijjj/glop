import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import { extensionIn } from '#backend/files/extension.ts';
import { extensionsIn } from './file-types.ts';

const OURS = extensionsIn(fileURLToPath(new URL('../../../extensions', import.meta.url)));

/** Each goes on with the extension that the first one begins. */
const GUIDES = ['extending', 'work-types', 'tools-validations', 'writing-guides', 'properties', 'file-types', 'page'];
const said = GUIDES.map((name) =>
  readFileSync(new URL(`../../../extensions/essentials/guides/${name}.md`, import.meta.url), 'utf8'),
).join('\n');
const [smallest = '', ...later] = Array.from(said.matchAll(/^```json\n([^]*?)^```$/gmu), ([, text = '']) => text);
/** The other blocks are for a project or another extension. */
const fields = later.filter((text) => text.startsWith('"'));
const read = (text: string) => z.record(z.string(), z.unknown()).parse(JSON.parse(text));
/** A list that is there already gets what comes later too. */
const withMore = (all: Readonly<Record<string, unknown>>, more: Readonly<Record<string, unknown>>) => ({
  ...all,
  ...Object.fromEntries(
    Object.entries(more).map(([field, now]) => {
      const had = all[field];
      return [field, Array.isArray(had) && Array.isArray(now) ? [...(had as unknown[]), ...(now as unknown[])] : now];
    }),
  ),
});

test('Glopper takes the extension in its guides, as it is at first and with all that comes later', () => {
  const whole = [smallest, ...fields.map((text) => `{${text}}`)].map(read).reduce(withMore);
  expect(extensionIn('flags', 'flags', smallest, OURS)).toMatchObject({ why: undefined, problems: [] });
  expect(extensionIn('flags', 'flags', JSON.stringify(whole), OURS)).toMatchObject({
    why: undefined,
    problems: [],
    forWork: {
      tools: [{ id: 'stripes', types: ['banner'] }, { id: 'width' }],
      properties: [{ id: 'flags/size' }, { id: 'assets/tags' }],
    },
  });
});
