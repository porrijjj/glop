import type { Cover } from '#calls/shapes/files.ts';
import { useProject } from '#page/data/project.ts';
import { iconOf } from '#page/pieces/icons.ts';

/** Gives the icon of the type of a file. */
export function useFileIcon() {
  const { fileTypes } = useProject().setup;
  return ({ type }: Pick<Cover, 'type'>) => iconOf(fileTypes.find(({ id }) => id === type)?.icon ?? 'file');
}
