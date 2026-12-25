import type { ComponentProps } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import type { Thumb } from '#page/pieces/thumb.tsx';
import { sayAbsent, sayBroken } from '#page/pieces/words.ts';

/** What a small picture is of, and where it stands. */
export type Kind = Required<Pick<ComponentProps<typeof Thumb>, 'icon' | 'place'>>;

/** Why a file can't be shown, or that what is there can't be read. A tile has its name under it already. */
export const absentOf = ({ place }: Kind, file: Cover, isBroken = false) => ({
  ...(isBroken ? sayBroken(file) : { says: sayAbsent(file.state) }),
  ...(place === 'card' && { name: file.name }),
});
