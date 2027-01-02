/** The frame of the popup, whatever is in it. What is open in it stands in the address, so closing it changes that. */
import type { ComponentProps } from 'react';
import { closeLink } from '#page/data/address.ts';
import { OverPage } from '#page/pieces/over-page.tsx';

export const PopupFrame = (
  props: Pick<ComponentProps<typeof OverPage>, 'title' | 'size' | 'keepsEscape' | 'children'>,
) => <OverPage onClose={closeLink} {...props} />;
