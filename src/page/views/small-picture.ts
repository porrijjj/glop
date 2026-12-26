import type { RefObject } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import { usePreview } from '#page/data/previews.ts';
import { useAgain } from '#page/pieces/again.ts';
import type { FileType } from '#page/pieces/file-type.ts';
import { useNear } from '#page/pieces/near.ts';
import { usePointed } from '#page/pieces/pointed.ts';
import { sayBroken } from '#page/pieces/words.ts';

/** Where the small picture of a file is, why nobody can see it, and whether somebody sees it or points at it. */
export function useSmallPicture(file: Cover, look: FileType, box: RefObject<Element | null>) {
  const near = useNear(box);
  const isPointed = usePointed(box);
  const preview = usePreview(file, look.draw, near);
  const { again, isDamaged, fail } = useAgain(file);
  const at = preview === 'damaged' ? undefined : preview?.at;
  const refused = look.refuses?.(file);
  const isBad = preview === 'damaged' || isDamaged;
  const why = refused === undefined ? (isBad ? sayBroken(file) : undefined) : { says: refused };
  return {
    // A browser only loads a picture again from what looks like another address
    at: at !== undefined && again > 0 ? `${at}#${again}` : at,
    why,
    again,
    fail,
    near,
    isPointed,
  };
}
