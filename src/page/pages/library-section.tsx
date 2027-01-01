/** One library: what it lists, and how to take it off. */
import type { Ref } from 'react';
import type { Installed, Listed, OneLibrary } from '#page/data/settings.ts';
import { Entries, More } from '#page/pieces/entry.tsx';
import type { Asks } from '#page/pieces/prompt.tsx';
import { WebLink } from '#page/pieces/web-link.tsx';
import { ExtensionSection } from './extension-list.tsx';
import { ListedRow, standingOf, type AroundRows } from './extension-rows.tsx';
import { LibraryFailed } from './with-retry.tsx';

interface LibraryProps extends AroundRows {
  one: OneLibrary;
  /** What it lists, or what was searched of that. */
  found: readonly Listed[];
  /** What is on this computer and what the project needs. */
  all: readonly Installed[];
  first: boolean;
  /** Whether why nobody can read it is said already, for all of them at once. */
  isSaid: boolean;
  /** Takes it off. */
  onRemove: () => void;
  ref: Ref<HTMLElement> | undefined;
}

export function LibrarySection({ one, found, all, first, isSaid, onRemove, ref, notes, ...rest }: LibraryProps) {
  const { id, name = id, repo, isBuiltIn, why, isFinal = false } = one;
  const last = { name: 'Remove library', asks: whetherToRemove(name), onChoose: onRemove };
  return (
    <ExtensionSection
      ref={ref}
      title={name}
      more={!isBuiltIn && <More name={name} deeds={[]} last={[last]} />}
      under={
        <span className="text-soft">
          <WebLink href={repo}>{repo.replace('https://', '')}</WebLink>
        </span>
      }
      first={first}
    >
      <LibraryFailed why={isSaid ? undefined : why} canRetry={!isFinal} />
      {why === undefined && found.length === 0 && <p className="text-soft">This library has no extensions yet.</p>}
      {found.length > 0 && (
        <Entries>
          {found.map((listed) => (
            <ListedRow
              key={listed.id}
              library={id}
              one={listed}
              standing={standingOf(listed, all)}
              note={notes[listed.id]}
              {...rest}
            />
          ))}
        </Entries>
      )}
    </ExtensionSection>
  );
}

const whetherToRemove = (name: string): Asks => ({
  title: `Remove ${name}?`,
  isDangerous: true,
  says: 'Installed extensions won’t be removed.',
});
