/** What a step comes to after what happened to it. */
import { expect, test } from 'vitest';
import { type AssetEvent, assetEvent } from './events.ts';
import { commentsOf, History } from './history.ts';

const [ANN, BO] = [{ name: 'Ann' }, { name: 'Bo' }];
const file = (path: string, letter: string) => ({ path, sha256: letter.repeat(64) });

const after = (...events: readonly AssetEvent[]) =>
  new History(events.map((event, n) => Object.assign({ id: String(n), at: new Date(n) }, event)));
const handIn = (step: string, who: typeof ANN, ...files: ReturnType<typeof file>[]): AssetEvent => ({
  what: 'handed in',
  who,
  step,
  files,
});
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

test('what was found about a file follows its name, and its maker stays', () => {
  const history = after(
    handIn('bake', ANN, file('left.txt', 'a'), file('right.txt', 'b')),
    handIn('ice', ANN, file('ice.txt', 'd')),
    found('bake', 0, { file: 'left.txt' }),
    found('ice', 1, { against: 'left.txt' }),
    handIn('bake', BO, file('west.txt', 'a'), file('right.txt', 'b')),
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
    handIn('bake', BO, file('left.txt', 'b'), file('right.txt', 'a')),
  );
  expect(history.step('bake')).toEqual({ maker: { by: 'Bo' }, files: [file('left.txt', 'b'), file('right.txt', 'a')] });
});

test('a link is live until it is handed in, like a file', () => {
  const [board, song] = [{ link: 'https://example.org/board' }, { path: 'song.txt' }];
  const live = assetEvent.parse({ what: 'live', step: 'ideas', files: [board, song] });
  expect(after(live).step('ideas').live).toEqual([board, song]);
  const handedIn: AssetEvent = { what: 'handed in', who: ANN, step: 'ideas', files: [board] };
  expect(after(live, handedIn).step('ideas')).toEqual({ maker: { by: 'Ann' }, files: [board], live: [song] });
});

test('a comment keeps a spot that only the type of its file understands', () => {
  const about = { step: 'ideas', path: 'level.json', sha256: 'a'.repeat(64), spot: { tile: [3, 4] } };
  const event = assetEvent.parse({ what: 'commented', text: 'Too steep.', about });
  expect(commentsOf({ events: [Object.assign({ id: '1', at: new Date(0) }, event)] })[0]?.about).toEqual(about);
});
