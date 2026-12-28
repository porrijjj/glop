import type { StagedWork, ListedFile, Step } from './shapes.ts';

/** A file as an object, also where a list has only its path. */
export const asFile = (file: string | ListedFile): ListedFile => (typeof file === 'string' ? { path: file } : file);

/** Whether what something is called is the address of a link. No path has a colon. */
export const isAddress = (called: string): boolean => called.includes('://');

/** What everything else calls it: its path, or the address of a link. */
export const addressOf = (file: ListedFile): string => ('link' in file ? file.link : file.path);

/** Everything a step's revision is about: its main files, with the links among them, and their attachments. */
export const handedIn = (step: Step) => [...(step.files ?? []), ...(step.attachments ?? [])];

/** Those that are files here. Nobody can check what is behind a link. */
export const withoutLinks = <T extends ListedFile>(files: readonly T[]): Exclude<T, { link: string }>[] =>
  files.filter((file): file is Exclude<T, { link: string }> => !('link' in file));

/** The files that show what a report says. */
export const evidenceOf = ({ report }: Step) =>
  [...(report?.results ?? []), ...(report?.review ? [report.review] : [])].flatMap((row) => row.evidence ?? []);

/** Every file a record lists, those together that somebody listed together. What was handed in comes first. */
export const listsOf = ({
  steps,
}: Pick<StagedWork, 'steps'>): { readonly step: Step; readonly files: ListedFile[] }[] =>
  [handedIn, ({ live = [] }: Step) => live, evidenceOf].flatMap((filesOf) =>
    steps.map((step) => ({ step, files: filesOf(step).map(asFile) })),
  );
