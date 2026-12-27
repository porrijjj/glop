/** The names of all icons, for whoever names one and for the page, which has a drawing for each. */
import { z } from 'zod';

/** Those a project or an extension can choose for a group of pills. */
export const chosenIcon = z.enum([
  'type',
  'stage',
  'requirement',
  'scope',
  'tag',
  'file-type',
  'flag',
  'pin',
  'ruler',
  'code',
  'star',
  'bolt',
]);
/** And those that a group gets which names none. */
export const plainIcon = z.enum(['diamond', 'hash', 'drop', 'wave']);
/** Every other one. */
export const lineIcon = z.enum([
  'filter',
  'arrange',
  'board',
  'check',
  'shapes',
  'wrench',
  'clock',
  'sound',
  'grid',
  'fork',
  'repeat',
  'refresh',
  'search',
  'down',
  'table',
  'left',
  'right',
  'close',
  'play',
  'pause',
  'stop',
  'text',
  'comment',
  'reset',
  'sliders',
  'shown',
  'hidden',
  'full',
  'fit',
  'actual',
  'globe',
  'people',
  'layers',
  'house',
  'task',
  'person',
  'image',
  'file',
  'info',
  'passed',
  'warning',
  'failed',
  'open',
  'folder',
  'download',
  'list',
  'descending',
  'ascending',
  'target',
  'copy',
  'gear',
  'more',
  'update',
]);

export const iconName = z.enum([...lineIcon.options, ...chosenIcon.options, ...plainIcon.options]);
export type LineIcon = z.infer<typeof lineIcon>;
export type GroupIcon = z.infer<typeof chosenIcon> | z.infer<typeof plainIcon>;
export type IconName = z.infer<typeof iconName>;

/** What is wrong with a name that is none of them. */
export const noIcon = (name: string): string =>
  `unknown icon ${name}; use one of ${iconName.options.toSorted().join(', ')}`;
