import { expect, test } from 'vitest';
import { obstaclesTo, type Setting } from './conditions.ts';
import { type FilesOfStep, fingerprintOf } from './fingerprint.ts';
import { type Asked, differenceOf, type GivenFor } from './given.ts';
import { progressOf, type Standing } from './progress.ts';
import type { GivenStatus, Result } from './shapes.ts';
import type { User } from './team.ts';
import { countingProblems } from './counting.ts';

const NOTHING = { files: false, earlier: [], values: [] };
const VALUES = { ...NOTHING, values: ['tags'] };
const DONE: Standing = { status: 'done', hasReview: true, isWaiting: false, isWrong: false, since: NOTHING };

test.each<[string, Partial<Standing>, string]>([
  ['done, and all is as it was', {}, 'done'],
  ['done, with other files', { since: { ...NOTHING, files: true } }, 'changed'],
  ['done, on another stage before it', { since: { ...NOTHING, earlier: ['mix'] } }, 'changed'],
  ['done, with another value', { since: { ...NOTHING, values: ['tags'] } }, 'changed'],
  ['done, and one before it is open again', { isWaiting: true }, 'waiting'],
  ['done, although nobody could have set that', { isWrong: true }, 'in review'],
  ['in review, with other files', { status: 'in review', since: { ...NOTHING, files: true } }, 'in review'],
  ['done without a review, with other files', { hasReview: false, since: { ...NOTHING, files: true } }, 'done'],
  ['in review, and its stage needs none any more', { hasReview: false, status: 'in review' }, 'in progress'],
])('%s', (_, said, progress) => {
  expect(progressOf({ ...DONE, ...said })).toBe(progress);
});

const TEAM: User[] = [{ id: 'nn22222222', name: 'Ann', type: 'person' }];
const LOOKED = { files: 'a', earlier: { mix: 'm' } };
const OLDER = { files: 'a', earlier: { mix: 'n' } };
const TASTED: Result = { id: 't', at: '', validation: 'taste', about: LOOKED, outcome: 'pass', finding: 'Sweet.' };
const REVIEWED: GivenStatus = {
  id: 'd',
  at: '',
  to: 'done',
  who: { by: 'Theo' },
  kind: 'person',
  given: { ...LOOKED, values: {} },
  required: { review: true, validations: ['taste'] },
  makers: [{ by: 'nn22222222' }],
  results: ['t'],
};
const { who: _who, ...ofNobody } = REVIEWED;
const { kind: _kind, ...withoutType } = REVIEWED;
const { required: _required, ...withoutRules } = REVIEWED;
const OVERRIDDEN = { ...REVIEWED, overridden: { taste: 'It is meant to be sour.' } };

test.each<[string, GivenStatus, Partial<Result>, boolean]>([
  ['with all of it', REVIEWED, {}, true],
  ['when somebody else made the files', { ...REVIEWED, who: { by: 'Cleo' } }, {}, true],
  ['when its reviewer made the files', { ...REVIEWED, who: { by: 'Ann' } }, {}, false],
  ['without who reviewed it', ofNobody, {}, false],
  ['without whether that was a person or an agent', withoutType, {}, false],
  ['without which rules applied', withoutRules, {}, false],
  ['without files', { ...REVIEWED, given: { files: fingerprintOf({}) } }, {}, false],
  ['without the result of a validation that was required', { ...REVIEWED, results: [] }, {}, false],
  ['with one that failed', REVIEWED, { outcome: 'fail' }, false],
  ['with one that failed and that its reviewer overrode', OVERRIDDEN, { outcome: 'fail' }, true],
  ['with one that was open', REVIEWED, { outcome: 'open' }, false],
  ['with one about other files', REVIEWED, { about: { files: 'b' } }, false],
  ['with one from before an earlier step changed', REVIEWED, { about: OLDER }, false],
  ['with such a one that is only about its own step', REVIEWED, { about: OLDER, looks_at: 'step' }, true],
  [
    'with one that failed, when it was not required',
    { ...REVIEWED, required: { review: true, validations: [] } },
    { outcome: 'fail' },
    true,
  ],
  [
    'by its maker, when its stage needed no review',
    { ...withoutType, who: { by: 'Ann' }, required: { review: false, validations: [] } },
    {},
    true,
  ],
])('a Done counts %s', (_, status, result, counts) => {
  const problems = countingProblems(TEAM, { status, results: [{ ...TASTED, ...result }] });
  expect(problems.length === 0).toBe(counts);
});

const THEN: GivenFor = { files: 'a', earlier: { mix: 'm' }, values: { tags: ['x', 'y'], size: null } };

const TAGS = { property: 'tags' };
const SIZE = { property: 'size' };

test.each<[string, Partial<GivenFor>, Asked[], object]>([
  ['nothing', {}, [TAGS, SIZE], NOTHING],
  ['the order of several choices', { values: { tags: ['y', 'x'] } }, [TAGS, SIZE], NOTHING],
  ['the files', { files: 'b' }, [], { ...NOTHING, files: true }],
  ['an earlier step', { earlier: { mix: 'n' } }, [], { ...NOTHING, earlier: ['mix'] }],
  ['the plan', { earlier: { mix: 'm', bake: 'b' } }, [], { ...NOTHING, earlier: ['bake'] }],
  ['two values', { values: { tags: ['x'], size: 'big' } }, [TAGS, SIZE], { ...NOTHING, values: ['tags', 'size'] }],
  ['a choice that a rule asks for', { values: { tags: ['x'] } }, [{ ...TAGS, choices: ['y'] }], VALUES],
  ['a choice that none asks for', { values: { tags: ['x', 'y', 'z'] } }, [{ ...TAGS, choices: ['y'] }], NOTHING],
  ['that there is none any more', { values: {} }, [{ ...TAGS, choices: [''] }], VALUES],
  ['a property that none asks about here', { values: { tags: ['x'] } }, [SIZE], NOTHING],
  ['only a rule, about something nobody saved', { values: { shape: 'round' } }, [{ property: 'shape' }], NOTHING],
])('what is different: %s', (_, said, asked, difference) => {
  expect(differenceOf(THEN, { ...THEN, ...said }, asked)).toEqual(difference);
});

const FINE: Setting = {
  progress: 'in review',
  hasReview: true,
  hasFiles: true,
  isLacking: false,
  isLocked: true,
  isUnchosen: false,
  hasNote: true,
  isOwnWork: false,
  mayReview: true,
  validations: { isLacking: false, isFailed: false, isOpen: false },
};
const { validations } = FINE;

test.each<[string, Partial<Setting>, string[]]>([
  ['all is there', {}, []],
  ['it is Changed, with the files that were in review', { progress: 'changed' }, []],
  ['it is Changed, with others', { progress: 'changed', isLocked: false }, ['has other files']],
  ['somebody edited the files while it was in review', { isLocked: false }, ['has other files']],
  ['nobody asked for a review', { progress: 'in progress' }, ['is not in review']],
  ['a reviewer asked for changes', { progress: 'needs changes' }, ['is not in review']],
  ['an earlier step is open', { progress: 'waiting' }, ['is waiting']],
  ['it is their own work', { isOwnWork: true }, ['is their own work']],
  ['only others review this type', { mayReview: false }, ['is not theirs to review']],
  ['a required value is gone', { isUnchosen: true }, ['needs a choice']],
  ['a required result is missing', { validations: { ...validations, isLacking: true } }, ['needs results']],
  ['a required one failed', { validations: { ...validations, isFailed: true } }, ['has failed']],
  ['one is open', { validations: { ...validations, isOpen: true } }, ['is open']],
])('done, when %s', (_, said, obstacles) => {
  expect(obstaclesTo('done', { ...FINE, ...said })).toEqual(obstacles);
});

test.each<[Parameters<typeof obstaclesTo>[0], Partial<Setting>, string[]]>([
  ['to do', { progress: 'waiting' }, []],
  ['in progress', { progress: 'done', hasFiles: false }, []],
  ['in progress', { progress: 'waiting' }, ['is waiting']],
  ['in review', { progress: 'to do', isOwnWork: true, hasNote: false }, []],
  ['in review', { hasFiles: false, isUnchosen: true }, ['has no files', 'needs a choice']],
  ['in review', { isLacking: true }, ['lacks files']],
  ['in review', { hasReview: false }, ['has no review']],
  ['needs changes', { isLocked: false, validations: { ...validations, isFailed: true } }, []],
  ['needs changes', { hasNote: false, isOwnWork: true }, ['is their own work', 'needs a note']],
  ['needs changes', { progress: 'done' }, ['is not in review']],
  ['done', { hasReview: false, progress: 'to do', isOwnWork: true, hasFiles: false, isLocked: false }, []],
  ['done', { hasReview: false, progress: 'waiting' }, ['is waiting']],
])('%s with %o', (to, said, obstacles) => {
  expect(obstaclesTo(to, { ...FINE, ...said })).toEqual(obstacles);
});

const made = (picture: string) => ({
  files: [{ path: 'cake.glb', sha256: '1', sources: [{ path: picture }] }],
  supporting: [{ path: picture, sha256: '2' }],
});

test.each<[string, FilesOfStep, boolean]>([
  ['another name, also where a file says what it was made from', made('cream.png'), true],
  ['a file more', { ...made('icing.png'), files: [...made('icing.png').files, { link: 'https://a.example' }] }, false],
  [
    'a supporting file that is a main file now',
    { files: [...made('icing.png').files, { path: 'icing.png', sha256: '2' }] },
    false,
  ],
  ['something else in a file', { ...made('icing.png'), supporting: [{ path: 'icing.png', sha256: '3' }] }, false],
  ['a file that is gone', { ...made('icing.png'), supporting: [{ path: 'icing.png' }] }, false],
])('files are the same with %s', (_, now, isSame) => {
  expect(fingerprintOf(now) === fingerprintOf(made('icing.png'))).toBe(isSame);
});
