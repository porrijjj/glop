/** One library: what it lists, and how to take it off. */
import type { Ref } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useRemovingLibrary } from '#page/data/adding-library.ts';
import { useInstalled, type Listed, type OneLibrary } from '#page/data/settings.ts';
import { Entries, More } from '#page/pieces/entry.tsx';
import { WebLink } from '#page/pieces/web-link.tsx';
import { ExtensionSection } from './extension-list.tsx';
import { ListedRow, type Notes, type SetNotes } from './extension-rows.tsx';
import { Failed } from './updates.tsx';

export interface AroundRows {
  project: ProjectId | undefined;
  notes: Notes;
  setNotes: SetNotes;
}

interface LibraryProps extends AroundRows {
  one: OneLibrary;
  /** What it lists, or what was searched of that. */
  found: readonly Listed[];
  first: boolean;
  /** Whether why nobody can read it is said already, for all of them at once. */
  isSaid: boolean;
  /** Hears once it is taken off, so the focus isn't lost with it. */
  onRemoved: () => void;
  ref: Ref<HTMLElement> | undefined;
}

export function LibrarySection({ one, found, first, isSaid, onRemoved, ref, ...rest }: LibraryProps) {
  const { id, name = id, repo, isBuiltIn, why } = one;
  const { remove, isRemoving, failed } = useRemovingLibrary(onRemoved);
  const last = { name: 'Remove library', asks: whetherToRemove(name), onChoose: () => remove({ library: id }) };
  return (
    <ExtensionSection
      ref={ref}
      title={name}
      more={!isBuiltIn && <More name={name} deeds={[]} last={last} off={isRemoving} />}
      under={<WebLink href={repo}>{repo.replace('https://', '')}</WebLink>}
      first={first}
    >
      <Failed why={failed} />
      <Failed why={isSaid ? undefined : why} />
      {why === undefined && found.length === 0 && <p className="text-soft">This library has no extensions yet.</p>}
      {found.length > 0 && <Rows library={id} all={found} {...rest} />}
    </ExtensionSection>
  );
}

const whetherToRemove = (name: string) => (
  <>
    <p>Remove {name} from your libraries?</p>
    <p className="text-soft">Extensions already installed from it remain installed.</p>
  </>
);

/** What one library lists. */
function Rows({ library, all, project, notes, setNotes }: AroundRows & { library: string; all: readonly Listed[] }) {
  const { data } = useInstalled(project);
  /** One from a folder or a file doesn't say its repo, and still is the one with this ID. */
  const isInstalled = ({ id, repo }: Listed) =>
    data?.extensions.some((one) => one.isHere && one.id === id && (one.repo ?? repo) === repo) === true;
  return (
    <Entries>
      {all.map((one) => (
        <ListedRow
          key={one.id}
          one={one}
          isInstalled={isInstalled(one)}
          note={notes[one.id]}
          {...{ library, project, setNotes }}
        />
      ))}
    </Entries>
  );
}
