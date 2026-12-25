/** What a step comes to after what happened to it. */
import { expect, test } from 'vitest';
import { type AssetEvent, assetEvent } from './events.ts';
import { commentsOf, History } from './history.ts';

const [ANN, BO, CY] = [{ name: 'Ann' }, { name: 'Bo' }, { name: 'Cy' }];
const file = (path: string, letter: string) => ({ path, sha256: letter.repeat(64) });

const after = (...events: readonly AssetEvent[]) =>
  new History(events.map((event, n) => Object.assign({ id: String(n), at: new Date(n) }, event)));
const handIn = (step: string, who: typeof ANN, ...files: ReturnType<typeof file>[]): AssetEvent => ({
  what: 'handed in',
  who,
  step,
  files,
});
/** The same after the events with these numbers. */
const following = (event: AssetEvent, ...numbers: readonly number[]): AssetEvent =>
  event.what === 'handed in' ? { ...event, follows: numbers.map(String) } : event;
/** About the hand-in with this number. */
const found = (step: string, number: number, about: { file?: string; against?: string }): AssetEvent => ({
  what: 'validated',
  step,
  hand_in: String(number),
  revision: '',
  validation: 'taste',
  outcome: 'pass',
  finding: 'Good.',
  ...(about.file !== undefined && { file: about.file }),
  ...(about.against !== undefined && { evidence: [{ ...file('photo.jpg', 'c'), against: about.against }] }),
});

const reviewed = (...results: string[]): AssetEvent => ({
  what: 'reviewed',
  who: CY,
  step: 'bake',
  hand_in: '0',
  revision: '',
  finding: 'Good.',
  type: 'person',
  verdict: 'approved',
  results,
});
/** The validations a review of two files covers after these events. */
const covers = (...events: readonly AssetEvent[]) => {
  const history = after(handIn('bake', ANN, file('left.txt', 'a'), file('right.txt', 'b')), ...events);
  return history.step('bake').report?.review?.validations;
};

test('what was found about a file follows its name, and its maker stays', () => {
  const history = after(
    handIn('bake', ANN, file('left.txt', 'a'), file('right.txt', 'b')),
    handIn('ice', ANN, file('ice.txt', 'd')),
    found('bake', 0, { file: 'left.txt' }),
    found('ice', 1, { against: 'left.txt' }),
    following(handIn('bake', BO, file('west.txt', 'a'), file('right.txt', 'b')), 0),
    found('bake', 0, { file: 'left.txt' }), // from a branch that didn't know the new name yet
  );
  const { maker, report } = history.step('bake');
  expect([maker, report?.results.map((one) => one.file)]).toEqual([{ by: 'Ann' }, ['west.txt']]);
  expect(history.step('ice').report?.results[0]?.evidence?.[0]?.against).toBe('west.txt');
});

test('two files that swap their names have to be looked at again', () => {
  const history = after(
    handIn('bake', ANN, file('left.txt', 'a'), file('right.txt', 'b')),
    found('bake', 0, { file: 'left.txt' }),
    following(handIn('bake', BO, file('left.txt', 'b'), file('right.txt', 'a')), 0),
  );
  expect(history.step('bake')).toEqual({ maker: { by: 'Bo' }, files: [file('left.txt', 'b'), file('right.txt', 'a')] });
});

test('two hand-ins that follow the same one are named until somebody hands in again', () => {
  const [base, better] = [file('base.txt', 'a'), file('better.txt', 'b')];
  const renamed = file('bottom.txt', 'a');
  const events = [
    handIn('bake', ANN, base),
    following(handIn('bake', BO, better), 0),
    following(handIn('bake', CY, renamed), 0),
  ];
  const history = after(...events);
  expect(history.problems('bake')).toEqual([
    'bake: handed in on two branches, once with better.txt and once with bottom.txt, so hand in again with all that should stay',
  ]);
  expect(history.step('bake').maker).toEqual({ by: 'Ann' });
  const again = after(...events, following(handIn('bake', CY, better), 1, 2));
  expect([again.problems('bake'), again.step('bake').maker]).toEqual([[], { by: 'Bo' }]);
});

test('a review covers only what its reviewer saw, and nothing that is missing', () => {
  const [left, right] = [found('bake', 0, { file: 'left.txt' }), found('bake', 0, { file: 'right.txt' })];
  expect(covers(left, reviewed('1'))).toEqual(['taste']);
  expect(covers(left, right, reviewed('1'))).toEqual([]);
  expect(covers(left, reviewed('1'), right)).toEqual([]);
  expect(covers(reviewed('9'))).toEqual([]);
});

test('a comment keeps a spot that only the type of its file understands', () => {
  const seen = { step: 'ideas', path: 'level.json', sha256: 'a'.repeat(64), spot: { tile: [3, 4] } };
  const event = assetEvent.parse({ what: 'commented', text: 'Too steep.', file: seen });
  expect(commentsOf({ events: [Object.assign({ id: '1', at: new Date(0) }, event)] })[0]?.file).toEqual(seen);
});
