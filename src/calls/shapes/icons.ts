/** The names of all icons, for whoever names one and for the page, and what each can be drawn on. */
import { z } from 'zod';

/**
 * The sizes that an icon can have a drawing for: how many units wide and high the square is that it is drawn on. It needs one
 * of them, and where it has none for a place, the nearest is used.
 */
export const iconSizes = [24, 13] as const;
export type IconSize = (typeof iconSizes)[number];

/** How thick a line is, in the units of its size, and how much air there is before and after the square. */
export const drawnAt: Readonly<Record<IconSize, { readonly line: number; readonly air: readonly [number, number] }>> = {
  /** For everything but pills. */
  24: { line: 1.7, air: [0, 0] },
  /** For pills, where a unit is a pixel, so every line can be exactly one. */
  13: { line: 1, air: [1, 2] },
};

/** A line drawing for each size it has one for: the `d` of a path in an SVG. */
export const drawings = z.object({
  24: z.string().exactOptional(),
  13: z.string().exactOptional(),
} satisfies Record<IconSize, z.ZodType>);
export type Drawings = z.infer<typeof drawings>;

/** Those a project or an extension can choose for a group of pills. */
export const chosenIcon = z.enum([
  'type',
  'stage',
  'requirement',
  'method',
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
  'book',
  'clock',
  'sound',
  'grid',
  'repeat',
  'search',
  'down',
  'table',
  'left',
  'right',
  'close',
  'play',
  'pause',
  'stop',
  'rocket',
  'restart',
  'text',
  'comment',
  'question',
  'react',
  'reset',
  'sliders',
  'shown',
  'hidden',
  'full',
  'fit',
  'actual',
  'globe',
  'window',
  'people',
  'layers',
  'house',
  'checkbox',
  'person',
  'image',
  'file',
  'info',
  'bell',
  'passed',
  'warning',
  'failed',
  'open',
  'folder',
  'download',
  'list',
  'descending',
  'ascending',
  'top',
  'target',
  'copy',
  'link',
  'gear',
  'more',
  'update',
  'bold',
  'bullets',
  'numbers',
  'attach',
  'emoji',
]);

/** All of Glopper. */
export const iconName = z.enum([...lineIcon.options, ...chosenIcon.options, ...plainIcon.options]);
/** One that an extension brings, with that in front, such as `flags/pennant`. */
export const broughtIcon = z.templateLiteral([
  z.string().regex(/[a-z0-9][a-z0-9-]*/u),
  '/',
  z.string().regex(/[a-z0-9][a-z0-9-]*/u),
]);
export const anyIcon = z.union([iconName, broughtIcon]);
export type OwnIcon = z.infer<typeof iconName>;
export type IconName = z.infer<typeof anyIcon>;

/** What is wrong with a name that is none of them. */
export const noIcon = (name: string): string =>
  `unknown icon ${name}; use one of ${iconName.options.toSorted().join(', ')}`;
