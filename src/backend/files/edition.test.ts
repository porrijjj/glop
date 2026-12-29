import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { z } from 'zod';
import { byCharacter } from '#backend/rules/lists.ts';
import { EDITION } from './edition.ts';
import * as events from './events.ts';
import * as formats from './formats.ts';
import type { Format } from './json.ts';

/** What the last release writes. After each release, both get the values of the new one. */
const RELEASED = { edition: 5, says: '6dc6a2bf73bd1a0a6dc4c6a106d21ba3b6eac0e26500ac8b40e859dede2282c6' };

type Kind = [name: string, format: Format<unknown>];
/** These files also hold pieces that no file consists of. */
const isKind = (one: [string, object]): one is Kind => 'number' in one[1];

test('the edition rises with the first change since the last release to what is saved', () => {
  const kinds = Object.entries<object>({ ...formats, ...events }).filter(isKind);
  const schemas = kinds
    .toSorted(([a], [b]) => byCharacter(a, b))
    .map(([name, { says }]) => [name, z.toJSONSchema(says, { io: 'input', unrepresentable: 'any' })]);
  const says = createHash('sha256').update(JSON.stringify(schemas)).digest('hex');
  expect(
    EDITION > RELEASED.edition,
    `Glopper saves something different from edition ${RELEASED.edition}, so raise EDITION in edition.ts, and the format number of each kind of file (${kinds.map(([name]) => name).join(', ')}) that would no longer be valid or have a different meaning. What it saves now is ${says}`,
  ).toBe(says !== RELEASED.says);
});
