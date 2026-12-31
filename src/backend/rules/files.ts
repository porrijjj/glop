import type { FileOfStep, ListedFile, Result, Step } from './shapes.ts';

/** A file as an object, also where a list has only its path. */
export const asFile = (file: string | ListedFile): ListedFile => (typeof file === 'string' ? { path: file } : file);

/** Whether what something is called is the address of a link. No path has a colon. */
export const isAddress = (called: string): boolean => called.includes('://');

/** How a record names a file of other work that it uses: with the ID of that work in front, such as `ID:arms.txt`. */
export const nameOfOther = (id: string, path: string): string => `${id}:${path}`;

/** Whose file such a name means, and its path in the folder of that work. None for one of the record itself. */
export function otherFile(name: string): { readonly id: string; readonly path: string } | undefined {
  const at = isAddress(name) ? -1 : name.indexOf(':');
  return at === -1 ? undefined : { id: name.slice(0, at), path: name.slice(at + 1) };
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
