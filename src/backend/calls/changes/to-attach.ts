/** What somebody attaches by naming some files: links with the address that always means the same, and all that those files need. */
import type { Now } from '#backend/cache/now.ts';
import { sizeOf } from '#backend/cache/stored.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Files } from '#backend/files/attach.ts';
import type { Change } from '#backend/files/change.ts';
import { foldersAmong } from '#backend/files/whole-folder.ts';
import { lastingFor } from './lasting.ts';
import { withNeeded } from './needed-too.ts';
import { placesOf } from './own-files.ts';
import type { StepHere } from './step-called.ts';

type Listed = NonNullable<Files['files']>[number];

/** What opens from a folder is called like `names` says, unless somebody has called it something before. */
function calledAs(own: StepHere, names: ReadonlyMap<string, string>, file: Listed): Listed {
  const [place = ''] = 'path' in file ? placesOf(own, [file.path]) : [];
  const name = file.name ?? names.get(place);
  return name === undefined ? file : { ...file, name };
}

/** `program` opens the only file that somebody named, which stands before all that it needs. */
const opening = (program: string | undefined, { files, supporting }: Files): Files => {
  const opened = <Of extends Listed>([first, ...others]: readonly Of[]): Of[] =>
    first === undefined ? [] : [{ ...first, program }, ...others];
  if (program === undefined) return { ...(files && { files }), ...(supporting && { supporting }) };
  return files ? { files: opened(files), ...(supporting && { supporting }) } : { supporting: opened(supporting ?? []) };
};

/** `came` is what nobody named like this, for the answer. */
export function toAttach(now: Before, own: StepHere, takes: TakesOf<'attach'>, all: Change) {
  const { files, supporting, program, fileInfo = {} } = takes;
  const { called, others: links } = lastingFor(now, own, files);
  const folders = foldersAmong(all, files, own.saved.folder);
  const main = files?.map((name) => folders.get(name)?.opens ?? called(name));
  const others = [...folders.values()].flatMap((folder) => folder.others);
  const names = new Map(Array.from(folders.values(), ({ opens, name }) => [opens, name]));
  const {
    brought,
    lacking,
    removed,
    files: named,
  } = withNeeded(
    now,
    own,
    {
      files: main,
      supporting: others.length > 0 ? [...(supporting ?? []), ...others] : supporting,
      opened: new Set(names.keys()),
    },
    all,
  );
  return {
    wanted: {
      removed,
      files: opening(program, {
        ...named,
        ...(named.files && { files: named.files.map((file) => calledAs(own, names, file)) }),
      }),
      fileInfo: Object.fromEntries(Object.entries(fileInfo).map(([name, info]) => [called(name), info])),
    },
    came: ({ db }: Now) => ({
      brought: [...brought],
      lacking: [...lacking],
      links,
      outside: all.outside.added.map(({ name, folder }) => ({ name, folder: folder.replaceAll('\\', '/') })),
      folders: Array.from(folders, ([folder, { opens, others: rest }]) => {
        const places = [opens, ...rest];
        return { folder, files: places.length, bytes: sizeOf(db, places) };
      }),
    }),
  };
}
