import { expect, test, vi } from 'vitest';
import { path, recordId, stepId } from '#calls/shapes/ids.ts';
import { readPlace, start, toAddress, withInside, withLink, type Link, type Place } from './address.ts';

const [lamp, boat] = [recordId.parse('a&b?c'), recordId.parse('boat')];
const links: Link[] = [
  { kind: 'record', record: lamp, in: 'flags/hull', step: 'shape', sub: 'main', at: 'x' },
  { kind: 'part', record: lamp, step: stepId.parse('shape.top') },
  { kind: 'file', path: path.parse('tasks/50% & more?.png'), record: boat, step: undefined },
];

test('an address keeps what is open, whatever is in the names', () => {
  const place = {
    page: 'my page',
    tab: 'a/b?c',
    on: lamp,
    in: 'details',
    step: 'shape',
    sub: 'main',
    at: 'x.live',
    over: links,
  };
  expect(readPlace(toAddress(place))).toEqual(place);
});

test('of a damaged address, what is left of it opens', () => {
  expect(readPlace('#/%E0%A4%A?over=record/').over).toEqual([]);
  const place = readPlace('#/tasks/all?over=nothing/x&over=file/%25E0%25A4&over=part/boat&over=record/boat');
  expect(place).toMatchObject({ page: 'tasks', tab: 'all', over: [{ kind: 'record', record: 'boat' }] });
});

test('a file runs only after somebody has started it here, whatever an address says', () => {
  const game = path.parse('tasks/50% & more?.html');
  const address = '#/tasks/all?over=part/boat/shape&over=run/tasks%2F50%2525 %26 more%253F.html';
  expect(readPlace(address).over).toHaveLength(1);
  vi.stubGlobal('location', { hash: '#/tasks/all?over=part/boat/shape' });
  start(game);
  expect(readPlace(address).over?.at(-1)).toEqual({ kind: 'run', path: game });
  expect(readPlace(location.hash)).toEqual(readPlace(address));
});

test('nothing is open twice', () => {
  const place: Place = { on: boat, over: links };
  expect(withLink(place, { kind: 'record', record: lamp }).over).toEqual(links.slice(0, 1)); // as it was left
  expect(withLink(place, { kind: 'record', record: boat }).over).toEqual([]); // it is beside the list
});

test('a line of a record that is open already is where it goes, and not the stage it was left at', () => {
  const place: Place = { on: boat, step: 'color', over: links };
  const line = { kind: 'record', at: 'x' } as const;
  expect(withLink(place, { ...line, record: lamp }).over).toEqual([{ ...line, record: lamp }]);
  expect(withLink(place, { ...line, record: boat })).toMatchObject({ on: boat, step: undefined, at: 'x', over: [] });
});

test('a stage is chosen in the record it is of', () => {
  const place: Place = { on: boat, step: 'color', over: links };
  expect(withInside(place, lamp, { step: 'color' })).toMatchObject({
    step: 'color',
    over: [{ step: 'color' }, {}, {}],
  });
  expect(withInside(place, null, { step: 'shape' })).toEqual({ ...place, step: 'shape' });
});
