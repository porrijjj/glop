/** The files that a step had before those it has now, for whoever compares them. */
import type { Now } from '#backend/cache/now.ts';
import { revisionOf } from '#backend/rules/revision.ts';
import type { Given } from '#calls/call.ts';
import type { earlierFiles as shape } from '#calls/shapes/workflow.ts';
import { Files } from './files.ts';
import type { Mentioned } from './names.ts';
import type { StagedHere } from './saved.ts';
import { whoIn } from './who.ts';

type EarlierFiles = Given<typeof shape>;

/** Each time that somebody saved what is in them, the newest first. The same files with other names are no others. */
function earlierIn({ saved, steps }: StagedHere, step: string) {
  const now = steps.get(step)?.given.files;
  const all = saved.events.flatMap((event) =>
    event.what === 'moved' && event.step === step && event.given ? event : [],
  );
  const own = all.filter(({ given, files, supporting }) => (files ?? supporting) !== undefined && given?.files !== now);
  return [...new Map(own.map((event) => [event.given?.files, event])).values()].toReversed();
}

/** `isFresh` leaves out what the maker said about them. */
export function earlierFilesOf(
  now: Now,
  own: StagedHere,
  step: string,
  mentioned: Mentioned,
  isFresh: boolean,
): EarlierFiles[] {
  const files = new Files(now, own.saved.folder, [], { past: () => own });
  type Listed = NonNullable<ReturnType<typeof earlierIn>[number]['files']>;
  const shown = (all: Listed = []) =>
    all.map((file) => {
      if ('link' in file) return { path: file.link };
      const state = files.since(file.path, file.sha256);
      return Object.assign({ path: files.placeOf(file.path) }, state && { state });
    });
  return earlierIn(own, step).map(({ id, at, who, given, note, files: main, supporting }) =>
    Object.assign(
      { id, at: at.toISOString(), files: shown(main), supporting: shown(supporting) },
      who && { who: whoIn(now, who, mentioned) },
      given && { revision: revisionOf(given) },
      note !== undefined && !isFresh && { note },
    ),
  );
}
