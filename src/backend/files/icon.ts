/** What an extension says of the icons it brings, in the `icons` of its `extension.json`, and how a file names any icon. */
import { z } from 'zod';
import { eitherOf, joined } from '#backend/rules/lists.ts';
import { lineProblem } from '#backend/rules/line-drawing.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import { broughtIcon, chosenIcon, iconName, type IconSize, iconSizes } from '#calls/shapes/icons.ts';
import type { Entry } from './entries.ts';
import { word } from './pieces.ts';

/** Nobody can draw a wrong one, so the file can't be used then, as with any other value that isn't one. */
const line = (size: number) =>
  z
    .string()
    .check(({ value, issues }) => {
      const why = lineProblem(value, size);
      if (why !== undefined) issues.push({ code: 'invalid_format', format: 'line', input: value, message: why });
    })
    .exactOptional();

const EITHER = iconSizes.join(' or ');
/** A line drawing for each size. Glopper gives it its thickness and its color. */
const drawn = z
  .strictObject({ 24: line(24), 13: line(13) } satisfies Record<IconSize, z.ZodType>, {
    error: (issue) =>
      issue.code === 'unrecognized_keys' ? `unknown size ${joined(issue.keys)}; use ${EITHER}` : undefined,
  })
  .check(({ value, issues }) => {
    if (Object.keys(value).length === 0)
      issues.push({
        code: 'too_small',
        origin: 'object',
        minimum: 1,
        input: value,
        message: `add an SVG path for ${EITHER}`,
      });
  });
export const icons = z.record(word, drawn);

/** One of these icons of Glopper, or any that an extension brings. */
const orBrought = <Of extends z.ZodEnum>(own: Of) =>
  z.union([own, broughtIcon], {
    error: ({ input }) =>
      input === undefined
        ? undefined
        : `use ${eitherOf([...own.options.map(String), 'EXTENSION/ID if it comes from an extension'])}`,
  });
export const anyIcon = orBrought(iconName);
/** For a group of pills. */
export const pillIcon = orBrought(chosenIcon);

export interface BroughtIcon extends Entry {
  readonly drawings: z.output<typeof icons>[string];
}
/** Those that an extension brings, each with its whole ID. */
export const iconsOf = (brings: { readonly id: string; readonly icons: z.output<typeof icons> }): BroughtIcon[] =>
  Object.entries(brings.icons).map(([id, drawings]) => ({
    id: wholeId(brings.id, id),
    extension: brings.id,
    drawings,
  }));
