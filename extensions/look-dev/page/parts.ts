import type { Part } from './part.tsx';

/** The parts in a folder, by the names of their files. */
export const partsOf = (files: Readonly<Record<string, Part>>): ReadonlyMap<string, Part> =>
  new Map(Object.entries(files).map(([file, part]) => [file.replaceAll(/^.*\/|\.tsx$/gu, ''), part]));
