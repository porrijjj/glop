/** What the viewer tells the type of an open file. */
import type { ComponentProps } from 'react';
import type { Given, Pin } from '#page/pieces/file-type.ts';
import type { Aim } from './aim.ts';
import { Frames } from './frames.tsx';
import { inText, type Around } from './in-text.tsx';
import type { Kept, Sight } from './kept.ts';
import type { Hears } from './learned.ts';
import { wayOf } from './sides.ts';
import type { Look } from './types.ts';

export interface About extends Around, Pick<ComponentProps<typeof Frames>, 'files' | 'iconOf' | 'tries'> {
  look: Look;
  /** The ID of its type. */
  type: string;
  kept: Kept;
  /** What the page remembers of what somebody saw here. */
  sight: Sight;
  hears: Hears;
  wheel: boolean;
  near: boolean;
  aim: Aim;
}

export const givenTo = (
  { look, type, files, iconOf, tries, hears, kept, sight, aim, wheel, near, ...around }: About,
  pins: readonly Pin[],
  repeats: boolean,
): Given => ({
  files,
  frame: (panes) => <Frames {...{ panes, files, iconOf, tries, kept }} look={look} learn={hears.measured} />,
  stands: files.length === 1 ? 'alone' : wayOf(kept.comparison?.way) === 'beside' ? 'beside' : 'over',
  pins,
  chosen: aim.chosen,
  choose: aim.choose,
  point: aim.pointing ? aim.point : undefined,
  before: sight.before,
  choices: kept.choices?.[type],
  keepChoices: (own) => kept.keepChoices({ ...kept.choices, [type]: own }),
  repeats,
  wheel,
  load: around.load,
  ...inText(around),
  near,
});
