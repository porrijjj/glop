/** What was handed in for a step before the files it has now, for whoever compares them. */
import type { Now } from '#backend/cache/now.ts';
import type { Given } from '#calls/call.ts';
import type { handIn as shape } from '#calls/shapes/workflow.ts';
import { Files } from './files.ts';
import type { Mentioned } from './names.ts';
import type { StagedHere } from './saved.ts';
import { whoIn } from './who.ts';

type HandIn = Given<typeof shape>;
type Saved = NonNullable<ReturnType<StagedHere['history']['handIn']>>;

/** The newest first. The same files with other names are no other hand-in. */
function earlierIn({ saved, history }: StagedHere, step: string): Saved[] {
  const own = saved.events.filter((event) => event.what === 'handed in' && event.step === step);
  const all = new Set(own.toReversed().flatMap(({ id }) => history.handIn(id) ?? []));
  const now = history.judged(step)?.names.hand_in;
  return [...all].filter(({ id }) => id !== now);
}

/** `isFresh` leaves out what the maker said about them. */
export function handInsOf(now: Now, own: StagedHere, step: string, mentioned: Mentioned, isFresh: boolean) {
  const files = new Files(now, own.saved.folder, [], { past: () => own });
  const shown = (all: Saved['files'] = []) =>
    all.map((file) => {
      if ('link' in file) return { path: file.link };
      const state = files.since(file.path, file.sha256);
      return Object.assign({ path: files.placeOf(file.path) }, state && { state });
    });
  return earlierIn(own, step).map(({ id, at, who, revision, note, files: main, attachments }): HandIn => {
    const made = { id, at: at.toISOString(), who: whoIn(now, who, mentioned) };
    return Object.assign(
      made,
      { files: shown(main), attachments: shown(attachments) },
      revision !== undefined && { revision },
      note !== undefined && !isFresh && { note },
    );
  });
}
