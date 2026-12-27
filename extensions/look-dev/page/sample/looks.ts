/** The groups of pills and the signs of records, for pieces that are handed them one by one. */
import type { Sign } from '#page/for-pieces.ts';

export const GROUPS = {
  type: { name: 'Asset type', icon: 'type', color: 'olive' },
  tags: { name: 'Tags', icon: 'tag', color: 'gray' },
  stage: { name: 'Stage', icon: 'stage', color: 'violet' },
  priority: { name: 'Priority', icon: 'flag', color: 'indigo' },
  place: { name: 'Location', icon: 'pin', color: 'cyan' },
} as const;

const TYPES = {
  epic: { name: 'Epic', icon: 'layers' },
  asset: { name: 'Asset', icon: 'shapes' },
  user: { name: 'User', icon: 'person' },
} as const;
export const FACES = {
  iris: { letters: 'IR', color: 'violet', shape: 'circle', userType: 'Person' },
  theo: { letters: 'TH', color: 'orchid', shape: 'circle', userType: 'Person' },
  maker: { letters: 'PM', color: 'olive', shape: 'square', userType: 'Agent' },
} as const;

export const signOf = (type: keyof typeof TYPES): Sign => ({ type: TYPES[type] });
