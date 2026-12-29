/** Who counts as a maker of the files of a step, after what happened to it. Nobody ever reviews their own work. */
import { expect, test } from 'vitest';
import { fingerprintOf } from '#backend/rules/fingerprint.ts';
import { isMaker, makersOf } from '#backend/rules/makers.ts';
import type { StagedEvent } from './events.ts';
import { History } from './history.ts';

const TEAM = [{ id: 'nn22222222', name: 'Ann', type: 'person' as const }];
const HERS = { path: 's.png', sha256: '1'.repeat(64) };
const COPY = { ...HERS, path: 'copy.png' };
const EDITED = { ...HERS, sha256: '2'.repeat(64) };

const attached = (who: string, file: typeof HERS, removed: readonly (typeof HERS)[] = []): StagedEvent => ({
  what: 'attached',
  who: { name: who },
  step: 'bake',
  files: [{ path: file.path }],
  ...(removed.length > 0 && { removed: removed.map(({ path }) => path) }),
  contents: Object.fromEntries([...removed, file].map(({ path, sha256 }) => [path, sha256])),
});
const detached = (who: string, file: typeof HERS): StagedEvent => ({
  what: 'attached',
  who: { name: who },
  step: 'bake',
  removed: [file.path],
  contents: { [file.path]: file.sha256 },
});
const asked = (who: string, file: typeof HERS): StagedEvent => ({
  what: 'moved',
  who: { name: who },
  step: 'bake',
  to: 'in review',
  given: { files: fingerprintOf({ files: [file] }) },
  files: [file],
});

test.each<[string, string, StagedEvent[], boolean]>([
  ['whoever attached a file', 'Ann', [attached('Ann', HERS), asked('Theo', HERS)], true],
  ['the same user by their ID', 'nn22222222', [attached('ann', HERS), asked('Theo', HERS)], true],
  ['whoever set these files to In review', 'Theo', [attached('Ann', HERS), asked('Theo', HERS)], true],
  [
    'whoever only set earlier files to In review',
    'Bo',
    [attached('Ann', HERS), asked('Bo', HERS), asked('Theo', EDITED)],
    false,
  ],
  ['anybody else', 'Cleo', [attached('Ann', HERS), asked('Theo', HERS)], false],
  [
    'whoever attached it before somebody else attached it again',
    'Ann',
    [attached('Ann', HERS), detached('Theo', HERS), attached('Theo', HERS), asked('Theo', HERS)],
    true,
  ],
  [
    'the same with a copy under another name',
    'Ann',
    [attached('Ann', HERS), attached('Theo', COPY, [HERS]), asked('Theo', COPY)],
    true,
  ],
  [
    'whoever edited it after they attached it, although somebody else attached that again',
    'Ann',
    [attached('Ann', HERS), detached('Theo', EDITED), attached('Theo', EDITED), asked('Theo', EDITED)],
    true,
  ],
  [
    'whoever attached a file that somebody else replaced with another one',
    'Ann',
    [attached('Ann', HERS), detached('Theo', HERS), attached('Theo', EDITED), asked('Theo', EDITED)],
    false,
  ],
])('the maker is %s', (_, name, events, isOwn) => {
  const all = events.map((event, n) => ({ ...event, id: String(n), at: new Date(n) }));
  const { made = { attached: [], asked: [] } } = new History(all).step('bake');
  const now = made.asked.map(({ files }) => files).slice(-1);
  expect(
    isMaker(
      TEAM,
      now.flatMap((files) => makersOf(made, files)),
      name,
    ),
  ).toBe(isOwn);
});
