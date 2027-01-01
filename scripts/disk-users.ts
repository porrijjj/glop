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
  // What was written by the time that somebody on it stopped waiting
  'src/backend/files/waits.ts',
  // Where projects and extensions are on it, and which Glopper runs on it
  'src/backend/files/at-home.ts',
  // Extensions and the programs they need are installed on it
  'src/backend/extensions/{file-types,guides,installed,installing,missing,onboarding,preparing,programs,skills,source,unpacked,with-code}.ts',
  'src/backend/files/folders.ts',
  'src/ways/drawn.ts',
  // A tool runs on it, and gets its question and gives its answer in files
  'src/backend/extensions/{answering,question}.ts',
  // The code of a type measures a file on it
  'src/backend/files/content.ts',
  // Glopper itself
  'src/ways/{open,page}.ts',
  // What somebody types or chooses is a folder or a file of it, before anybody knows whether that is a project, and Git has
  // the same project in several of them
  'src/backend/files/{around,git,inside,on-computer,read-on-computer,real-path,why-no-project}.ts',
  'src/ways/command/paths.ts',
  // Tests and tries make up projects on it
  'src/backend/files/{made-up,no-disk-waits}.ts',
];

const FROM_DISK = /from '(?:node:fs|node:fs\/promises|#backend\/storage\/disk\/[^']+)'/u;

/** One that doesn't use the disk has to leave the list. */
const filesOf = (list: string[]): string[] =>
  list.flatMap((one) => {
    const [, before = '', names = '', after = ''] = /^(.*)\{(.*)\}(.*)$/u.exec(one) ?? [];
    const files = names === '' ? [one] : names.split(',').map((name) => before + name + after);
    const other = files.find((file) => !FROM_DISK.test(readFileSync(file, 'utf8')));
    if (other !== undefined)
      throw new Error(`${other} no longer uses the disk, so take it off the list in scripts/disk-users.ts`);
    return files;
  });

/** All of those in a folder, the storage itself, and what only tests use there. */
export const diskUsers = (folder: string): string[] => [
  ...(folder === 'src/backend/storage' ? [`${folder}/{disk,memory}/**`] : []),
  ...filesOf(ALWAYS_HERE).filter((file) => file.startsWith(`${folder}/`)),
  `${folder}/**/{sample*,merge.{asked,rows}}.ts`,
];

/** What everybody else is told. */
export const DISK = ['node:fs', 'node:fs/promises'].map((name) => ({
  name,
  message:
    'Ask the storage of the project, see src/backend/storage/storage.ts, or what keeps the settings of somebody, see src/backend/files/keeps.ts. The list in scripts/disk-users.ts says who may use the disk.',
}));

/** Which folders that is about. The page and the app have rules of their own. */
export const isStored = (folder: string) => /^src\/(?:backend|ways)/u.test(folder);
