import type { ComponentProps } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import { smallPlaces, type Thumb } from '#page/pieces/thumb.tsx';

type Why = Omit<NonNullable<ComponentProps<typeof Thumb>['absent']>, 'name'>;

/** What a small picture is of, and where it stands. */
export type Kind = Required<Pick<ComponentProps<typeof Thumb>, 'icon' | 'place'>>;

/** Why a file can't be shown. */
export const absentOf = ({ place }: Kind, { name }: Cover, why: Why) => ({
  ...why,
  ...(smallPlaces[place].isNameless && { name }),
});
