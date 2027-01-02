import { MADE } from '#calls/shapes/record-link.ts';
import type { FileOfStep, ListedFile, Result, Step } from './shapes.ts';

/** A file as an object, also where a list has only its path. */
export const asFile = (file: string | ListedFile): ListedFile => (typeof file === 'string' ? { path: file } : file);

/** Whether what something is called is the address of a link. No path has a colon. */
export const isAddress = (called: string): boolean => called.includes('://');

/** How a record names a file of other work that it uses: with the ID of that work in front, such as `ID:arms.txt`. */
export const nameOfOther = (id: string, path: string): string => `${id}:${path}`;

/** What stands in front of a path, and the path after it. None for the path of a file alone. */
function inFront(name: string): readonly [front: string, path: string] | undefined {
  const at = isAddress(name) ? -1 : name.indexOf(':');
  return at === -1 ? undefined : [name.slice(0, at), name.slice(at + 1)];
}

/** Whose file such a name means, and its path in the folder of that work. None for one of the record itself. */
export function otherFile(name: string): { readonly id: string; readonly path: string } | undefined {
  const [id = '', path = ''] = inFront(name) ?? [];
  return MADE.test(id) ? { id, path } : undefined;
}

/**
 * How everybody names a file in a folder outside of the project, which each computer can have somewhere else: with what the
 * project calls that folder in front, such as `Art:oak/color.png`. It is also its place.
 */
export const nameOutside = (folder: string, path: string): string => `${folder}:${path}`;

/** A folder with only one letter would be a drive, and one like an ID other work. So the project calls neither like this. */
export const canBeOutside = (folder: string): boolean => folder.length > 1 && !MADE.test(folder);

/** The folder and the path that such a name means. None for any other file, and for a full path, which begins with a drive. */
export function outsideFile(name: string): { readonly folder: string; readonly path: string } | undefined {
  const [folder = '', path = ''] = inFront(name) ?? [];
  return canBeOutside(folder) && !folder.includes('/') ? { folder, path } : undefined;
}

/** The place of a file of a record, from the folder of the project. A path that starts with `/` says that itself. */
export function placeIn(folder: string, path: string): string {
  if (path.startsWith('/')) return path.slice(1);
  return folder === '' || outsideFile(path) ? path : `${folder}/${path}`;
}

/** What everything else calls it: its path, or the address of a link. */
export const addressOf = (file: ListedFile): string => ('link' in file ? file.link : file.path);

/** What is in a file, as its fingerprint. For a link its address stands for that. None while nobody knows it. */
export const contentOf = (file: FileOfStep): string | undefined => ('link' in file ? file.link : file.sha256);

/** Everything that somebody attached to a step: its main files, with the links among them, and those that support them. */
export const attachedTo = ({ files = [], supporting = [] }: Pick<Step, 'files' | 'supporting'>): FileOfStep[] => [
  ...files,
  ...supporting,
];

/** Those that are files here. Nobody can check what is behind a link. */
export const withoutLinks = <T extends ListedFile>(files: readonly T[]): Exclude<T, { link: string }>[] =>
  files.filter((file): file is Exclude<T, { link: string }> => !('link' in file));

/** The files that show what somebody found. */
export const evidenceIn = (rows: readonly Pick<Result, 'evidence'>[]) => rows.flatMap(({ evidence = [] }) => evidence);

/** Every file that a step names, also what shows what somebody found. `results` can be only those that count now. */
export const listedBy = (step: Step, results: readonly Result[] = step.results ?? []): FileOfStep[] => [
  ...attachedTo(step),
  ...evidenceIn([...results, ...(step.status ? [step.status] : [])]),
];
