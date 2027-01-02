import type { Cover } from '#calls/shapes/files.ts';
import { useProject } from '#page/data/project.ts';

type Typed = Pick<Cover, 'type'>;

/** Gives what the type of a file is called, and its icon. */
export function useFileType() {
  const { fileTypes } = useProject().setup;
  return ({ type }: Typed) => fileTypes.find(({ id }) => id === type);
}

export function useFileIcon() {
  const typeOf = useFileType();
  return (file: Typed) => typeOf(file)?.icon ?? 'file';
}
