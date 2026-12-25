import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { z } from 'zod';
import { extensionIn } from '#backend/files/extension.ts';

const said = readFileSync(new URL('../../skill/extending.md', import.meta.url), 'utf8');
const [smallest = '', ...later] = Array.from(said.matchAll(/^```json\n([^]*?)^```$/gmu), ([, text = '']) => text);
const read = (text: string) => z.record(z.string(), z.unknown()).parse(JSON.parse(text));
/** What it says to put beside `area`. Everything else goes into that. */
const BESIDE = new Set(['prepare', 'programs', 'file_types']);

test('glop takes the extension in its guide, as it is at first and with all that comes later', () => {
  const all = read(smallest);
  const more = later.flatMap((text) => Object.entries(read(`{${text}}`)));
  const beside = Object.fromEntries(more.filter(([key]) => BESIDE.has(key)));
  const area = {
    ...z.looseObject({}).parse(all['area']),
    ...Object.fromEntries(more.filter(([key]) => !BESIDE.has(key))),
  };
  const whole = extensionIn('flags', 'flags', JSON.stringify({ ...all, ...beside, area }));
  expect(extensionIn('flags', 'flags', smallest)).toMatchObject({ why: undefined, problems: [] });
  expect(whole).toMatchObject({ why: undefined, problems: [], area: { tools: [{ id: 'stripes' }] } });
});
