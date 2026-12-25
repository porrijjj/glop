import type { RefObject } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import { usePreview } from '#page/data/previews.ts';
import { useAgain } from '#page/pieces/again.ts';
import { useNear } from '#page/pieces/near.ts';
import { usePointed } from '#page/pieces/pointed.ts';

type Draw = Parameters<typeof usePreview>[1];

/** Where the small picture of a file is, whether it can be read, and whether somebody sees it or points at it. */
export function useSmallPicture(file: Cover, draw: Draw, box: RefObject<Element | null>) {
  const near = useNear(box);
  const isPointed = usePointed(box);
  const preview = usePreview(file, draw, near);
  const { again, isDamaged, fail } = useAgain(file);
  const at = preview === 'damaged' ? undefined : preview?.at;
  return {
    // A browser only loads a picture again from what looks like another address
    at: at !== undefined && again > 0 ? `${at}#${again}` : at,
    isBad: preview === 'damaged' || isDamaged,
    again,
    fail,
    near,
    isPointed,
  };
}
