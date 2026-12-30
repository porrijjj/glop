/** Which files use the disk without the storage of a project. `oxlint.config.ts` refuses it everywhere else. */
import { readFileSync } from 'node:fs';

/**
 * A project can be kept anywhere, so only `src/backend/storage/disk/` knows that it is on a disk. These use the disk all the
 * same, since what they open is always on this computer.
 */
const ALWAYS_HERE = [
  // What Glopper keeps to be faster, and makes again at any time
  'src/backend/cache/{database,ours,pictures}.ts',
  'src/ways/{previews,websites/send}.ts',
  // How it writes that, and lets only one program at a time do so
  'src/backend/files/{flushed,lock,move}.ts',
  // Extensions and the programs they need are installed on it
  'src/backend/extensions/{file-types,guides,installed,installing,missing,preparing,programs,skills,source,unpacked,with-code}.ts',
  'src/ways/drawn.ts',
  // A tool runs on it, and gets its question and gives its answer in files
  'src/backend/extensions/{answering,question}.ts',
  // Glopper itself
  'src/ways/{open,page}.ts',
  // What somebody types or chooses is a folder or a file of it, before anybody knows whether that is a project
  'src/backend/files/{around,real-path,why-no-project}.ts',
  'src/ways/command/paths.ts',
  // Tests and tries make up projects on it
  'src/backend/files/{made-up,no-disk-waits}.ts',
];

/**
 * These still use the disk for a project, or for what somebody set for all of them, and haven't moved to the storage yet. A
 * file only ever leaves this list. Nothing new comes onto it.
 */
const NOT_MOVED = [
  'src/backend/cache/{content,contents,found}.ts',
  'src/backend/extensions/needing.ts',
  'src/backend/files/{at-home,content,copied,file-at,fingerprints,folders,git,home,ids,inside}.ts',
  'src/backend/files/{needed,needs,parts,pointer,sizes-aside,team,unsent-files}.ts',
  'src/ways/{files,send,unsent}.ts',
];

const FROM_DISK = /from '(?:node:fs|node:fs\/promises|#backend\/storage\/disk\/[^']+)'/u;

/** One that doesn't use the disk has to leave its list. */
const filesOf = (list: string[]): string[] =>
  list.flatMap((one) => {
    const [, before = '', names = '', after = ''] = /^(.*)\{(.*)\}(.*)$/u.exec(one) ?? [];
    const files = names === '' ? [one] : names.split(',').map((name) => before + name + after);
    const other = files.find((file) => !FROM_DISK.test(readFileSync(file, 'utf8')));
    if (other !== undefined)
      throw new Error(`${other} no longer uses the disk, so take it off its list in scripts/disk-users.ts`);
    return files;
  });

/** All of both in a folder, the storage itself, and what only tests use there. */
export const diskUsers = (folder: string): string[] => [
  ...(folder === 'src/backend/storage' ? [`${folder}/disk/**`] : []),
  ...filesOf([...ALWAYS_HERE, ...NOT_MOVED]).filter((file) => file.startsWith(`${folder}/`)),
  `${folder}/**/{sample*,merge.{asked,rows}}.ts`,
];

/** What everybody else is told. */
export const DISK = ['node:fs', 'node:fs/promises'].map((name) => ({
  name,
  message:
    'Ask the storage of the project, see src/backend/storage/storage.ts and the two lists in scripts/disk-users.ts.',
}));

/** Which folders that is about. The page and the app have rules of their own. */
export const isStored = (folder: string) => /^src\/(?:backend|ways)/u.test(folder);
