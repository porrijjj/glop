import { useState, type RefObject } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import { usePreview } from '#page/data/previews.ts';
import { didNotLoad } from '#page/pieces/elsewhere.ts';
import { useNear } from '#page/pieces/near.ts';
import { usePointed } from '#page/pieces/pointed.ts';

type Draw = Parameters<typeof usePreview>[1];

/** Where the small picture of a file is, whether it can be read, and whether somebody sees it or points at it. */
export function useSmallPicture(file: Cover, draw: Draw, box: RefObject<Element | null>) {
  const near = useNear(box);
  const isPointed = usePointed(box);
  const preview = usePreview(file, draw, near);
  const [broken, setBroken] = useState<string>();
  const at = preview === 'damaged' ? undefined : preview?.at;
  const from = at ?? file.url;
  const fail = () => {
    setBroken(from);
    didNotLoad(file);
  };
  const isBad = preview === 'damaged' || (broken !== undefined && broken === from);
  return { at, isBad, fail, near, isPointed };
}
