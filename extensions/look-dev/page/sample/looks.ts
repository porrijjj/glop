/** The groups of pills and the signs of records, for pieces that are handed them one by one. */
import type { Row, Sign } from '#page/for-pieces.ts';
import { TYPES } from './setup.ts';

export const GROUPS = {
  type: { name: 'Asset type', icon: 'type', color: 'olive' },
  tags: { name: 'Tags', icon: 'tag', color: 'gray' },
  stage: { name: 'Stage', icon: 'stage', color: 'violet' },
  priority: { name: 'Priority', icon: 'flag', color: 'indigo' },
  place: { name: 'Location', icon: 'pin', color: 'cyan' },
} as const;

export const typeSign = (type: Row['type']): Sign => {
  const { name, icon } = TYPES.find(({ id }) => id === type) ?? { name: 'Record', icon: 'file' };
  return { type: { name, icon } };
};
