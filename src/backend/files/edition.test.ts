import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { z } from 'zod';
import { byCharacter } from '#backend/rules/lists.ts';
import { EDITIONS } from './edition.ts';
import * as events from './events.ts';
import * as formats from './formats.ts';
import type { Format } from './json.ts';

/** What the last release writes, with the kinds of files it knows. After each release, all of it gets the values of the new one. */
const RELEASED = {
  edition: 7,
  says: '05ea42f6ff222ea1f01720026a4ac93cd83f902e445b69d9538b73de919d19f4',
  kinds: [
    'project',
    'statuses',
    'properties',
    'guides',
    'tools',
    'validations',
    'pages',
    'user',
    'byHand',
    'staged',
    'part',
    'marker',
    'byHandEvent',
    'stagedEvent',
  ],
};
/**
 * Whole new kinds of files that the last release ignores, each with what it does in a project that has one, as somebody
 * tried it. A change to a kind it knows never belongs here. After each release this is empty again.
 */
const IGNORED: Readonly<Record<string, string>> = {};

type Kind = [name: string, format: Format<unknown>];
/** These files also hold pieces that no file consists of. */
const isKind = (one: [string, object]): one is Kind => 'number' in one[1];

test('the edition rises with the first change since the last release to what is saved', () => {
  const kinds = Object.entries<object>({ ...formats, ...events }).filter(isKind);
  const known = Object.keys(IGNORED).filter((name) => RELEASED.kinds.includes(name));
  expect(known, 'The last release knows these kinds of files, so take them out of IGNORED').toEqual([]);
  const schemas = kinds
    .filter(([name]) => !Object.hasOwn(IGNORED, name))
    .toSorted(([a], [b]) => byCharacter(a, b))
    .map(([name, { says }]) => [name, z.toJSONSchema(says, { io: 'input', unrepresentable: 'any' })]);
  const says = createHash('sha256').update(JSON.stringify(schemas)).digest('hex');
  expect(
    Math.max(...EDITIONS) > RELEASED.edition,
    `Glopper saves something different from edition ${RELEASED.edition}, so add one to EDITIONS in edition.ts, and the format number of each kind of file (${kinds.map(([name]) => name).join(', ')}) that would no longer be valid or have a different meaning. What it saves now is ${says}`,
  ).toBe(says !== RELEASED.says);
});
