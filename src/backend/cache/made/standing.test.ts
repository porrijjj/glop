/** What a step comes to after what happened to it, as it is saved. */
import { expect, test } from 'vitest';
import { SETUP } from '#backend/cache/sample-extension.ts';
import { fingerprintOf } from '#backend/rules/fingerprint.ts';
import { typeWith } from '#backend/rules/staged-type.ts';
import { workflowOf } from '#backend/rules/steps.ts';
import { type StagedEvent, stagedEvent } from '#backend/files/events.ts';
import { History } from '#backend/files/history.ts';
import { commentsOf, stagedNow } from '#backend/files/now.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { saidNow } from '#backend/files/said.ts';

const [ANN, BO, CY] = [{ name: 'Ann' }, { name: 'Bo' }, { name: 'Cy' }];
type Who = typeof ANN;
const file = (path: string, letter: string) => ({ path, sha256: letter.repeat(64) });
type File = ReturnType<typeof file>;

const placed = (events: readonly StagedEvent[]) =>
  events.map((event, n) => Object.assign({ id: String(n), at: new Date(n), order: new Date(n) }, event));
const after = (...events: readonly StagedEvent[]) => new History(placed(events));

const attached = (who: Who, ...paths: readonly string[]): StagedEvent => ({
  what: 'attached',
  who,
  step: 'bake',
  files: paths.map((path) => ({ path })),
});
const detached = (who: Who, ...removed: readonly string[]): StagedEvent => ({
  what: 'attached',
  who,
  step: 'bake',
  removed,
});
const inReview = (who: Who, ...files: readonly File[]): StagedEvent => ({
  what: 'moved',
  who,
  step: 'bake',
  to: 'in review',
  given: { files: fingerprintOf({ files }) },
  files,
});
const reviewed = (who: Who, ...files: readonly File[]): StagedEvent => ({
  what: 'moved',
  who,
  step: 'bake',
  to: 'done',
  given: { files: fingerprintOf({ files }), values: {} },
  required: { review: true, validations: [], properties: {}, later: [] },
  user_type: 'person',
});
/** In a stage that needs no review. */
const finished = (who: Who, ...files: readonly File[]): StagedEvent => ({
  what: 'moved',
  who,
  step: 'bake',
  to: 'done',
  given: { files: fingerprintOf({ files }), values: {} },
  required: { review: false, validations: [], properties: {}, later: [] },
  files,
});
const tasted = (path: string, ...files: readonly File[]): StagedEvent => ({
  what: 'validated',
  step: 'bake',
  about: { files: fingerprintOf({ files }) },
  validation: 'taste',
  outcome: 'pass',
  finding: 'Good.',
  file: path,
  sha256: files.find((one) => one.path === path)?.sha256 ?? '',
});

const TYPE = typeWith(SETUP.extensionOf({ type: 'assets/asset', stagedType: 'cakes/cake' }), 'cakes/cake');
/** The rules of an extension that says of this stage that it needs no review. */
const WITHOUT: Parameters<typeof workflowOf>[0] = {
  ...TYPE,
  stages: TYPE.stages.map((stage) => ({ ...stage, approval: null })),
};

/** Where the step then stands by the rules of today, and what counts of what was found about it. */
function standsBy(type: Parameters<typeof workflowOf>[0], ...events: readonly StagedEvent[]) {
  const saved: SavedStaged = {
    type: 'assets/asset',
    subtype: 'cakes/cake',
    stagedType: 'cakes/cake',
    id: 'cake',
    place: 'cake',
    text: {
      type: 'assets/asset',
      subtype: 'cakes/cake',
      name: 'Cake',
      about: null,
      files: [],
      properties: {},
      steps: [{ stage: 'bake' }],
      data: null,
    },
    parts: new Map(),
    folder: undefined,
    events: placed(events),
  };
  return workflowOf(type, stagedNow(saved), []).get('bake');
}
const progressBy = (...asked: Parameters<typeof standsBy>) => standsBy(...asked)?.workflowProgress;

const [CAKE, OTHER] = [file('cake.txt', 'a'), file('cake.txt', 'b')];

test('work that was done stays so when only the rules about its review change', () => {
  const own = [attached(ANN, 'cake.txt'), finished(ANN, CAKE)];
  const checked = [attached(ANN, 'cake.txt'), inReview(ANN, CAKE), reviewed(BO, CAKE)];
  expect([progressBy(WITHOUT, ...own), progressBy(TYPE, ...own)]).toEqual(['done', 'done']);
  expect([progressBy(TYPE, ...checked), progressBy(WITHOUT, ...checked)]).toEqual(['done', 'done']);
});

test('and it meets the rules of today once its files are different', () => {
  const own = [attached(ANN, 'cake.txt'), finished(ANN, CAKE), attached(ANN, 'cream.txt')];
  expect([progressBy(WITHOUT, ...own), progressBy(TYPE, ...own)]).toEqual(['done', 'changed']);
  expect(progressBy(TYPE, ...own, inReview(ANN, CAKE, file('cream.txt', 'c')))).toBe('in review');
});

test('nobody approves what they made, whatever brought that into the files', () => {
  const start = [attached(ANN, 'cake.txt'), inReview(BO, CAKE)];
  const all = [ANN, BO, CY].map((who) => progressBy(TYPE, ...start, reviewed(who, CAKE)));
  expect(all).toEqual(['in review', 'in review', 'done']);
});

test('what two people attached at the same time is all there, and each file has its own makers', () => {
  const history = after(
    attached(ANN, 'left.txt', 'right.txt'),
    attached(BO, 'top.txt'),
    detached(BO, 'right.txt'),
    attached(CY, 'right.txt'),
  );
  const { files, made } = history.step('bake');
  expect(files).toEqual([{ path: 'left.txt' }, { path: 'top.txt' }, { path: 'right.txt' }]);
  expect(made?.attached.map(({ by }) => by)).toEqual(['Ann', 'Bo', 'Cy']);
});

test('a result counts for the same files, whatever they are called, and names the one it was about', () => {
  const [left, right] = [file('left.txt', 'a'), file('right.txt', 'b')];
  const start = [attached(ANN, 'left.txt', 'right.txt'), inReview(ANN, left, right), tasted('left.txt', left, right)];
  const renamed = [detached(ANN, 'left.txt'), attached(ANN, 'west.txt'), inReview(ANN, right, file('west.txt', 'a'))];
  expect(standsBy(TYPE, ...start, ...renamed)?.results.map((one) => one.file)).toEqual(['west.txt']);
  const other = [attached(ANN, 'left.txt'), inReview(ANN, left, file('right.txt', 'c'))];
  expect(standsBy(TYPE, ...start, ...other)?.results).toEqual([]);
  expect(standsBy(TYPE, ...start, ...other, inReview(ANN, left, right))?.results).toHaveLength(1);
});

test('a name for the next move counts until somebody sets a status, and then whoever made that move last', () => {
  const given: StagedEvent = { what: 'assigned', who: CY, step: 'bake', to: BO };
  const [added, asked] = [attached(ANN, 'cake.txt'), inReview(CY, OTHER)];
  const all = [
    [added, given],
    [given, added],
    [given, asked],
    [asked, given],
    [asked, given, reviewed(ANN, OTHER)],
  ];
  const now = all.map((events) => after(...events));
  expect(now.map((one) => one.named('bake')?.by)).toEqual(['Bo', 'Bo', undefined, 'Bo', undefined]);
  expect(now.map((one) => one.last('bake', 'make')?.by)).toEqual(['Ann', 'Ann', 'Cy', 'Cy', 'Cy']);
  expect(now.at(-1)?.last('bake', 'review')?.by).toBe('Ann');
});

const allowed = (path: string) => stagedEvent.says.safeParse(attached(ANN, path)).success;

test('a name that some system has no file for is refused', () => {
  const names = [
    'con.txt',
    'art/Aux',
    'nul .png',
    './a.png',
    'a//b.png',
    'a/',
    'a/./b.png',
    'a?.png',
    'a.',
    'b /a.png',
  ];
  expect(names.filter(allowed)).toEqual([]);
  expect(['.hidden/a.png', 'console.png', 'com10.txt', 'a b/c d.png', 'Größe (2).png'].filter(allowed)).toHaveLength(5);
});

test('a comment keeps a spot that only the type of its file understands', () => {
  const seen = { step: 'ideas', path: 'level.json', sha256: 'a'.repeat(64), spot: { tile: [3, 4] } };
  const event = stagedEvent.says.parse({ what: 'commented', text: 'Too steep.', file: seen });
  const events = saidNow([Object.assign({ id: '1', at: new Date(0), order: new Date(0) }, event)]);
  expect(commentsOf({ events })[0]?.file).toEqual(seen);
});
