import { expect, test } from 'vitest';
import { lower } from '#calls/shapes/lower.ts';

test('a name is right inside a sentence', () => {
  expect(['Asset type', 'NPC group', 'Requested by'].map(lower)).toEqual(['asset type', 'NPC group', 'requested by']);
});
