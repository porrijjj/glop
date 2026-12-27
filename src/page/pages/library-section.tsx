/** One library: what it lists, and how to take it off. */
import type { Ref } from 'react';
import { useRemovingLibrary } from '#page/data/adding-library.ts';
import type { Installed, Listed, OneLibrary } from '#page/data/settings.ts';
import { Entries, More } from '#page/pieces/entry.tsx';
import { useRefocus } from '#page/pieces/refocus.ts';
import { WebLink } from '#page/pieces/web-link.tsx';
import { ExtensionSection } from './extension-list.tsx';
import { deedOf, ListedRow, standingOf, type AroundRows } from './extension-rows.tsx';
import { Facts } from './facts.tsx';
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
  /** Hears once it is taken off, so the focus isn't lost with it. */
  onRemoved: () => void;
  ref: Ref<HTMLElement> | undefined;
}

export function LibrarySection({ one, found, all, first, isSaid, onRemoved, ref, notes, ...rest }: LibraryProps) {
  const { id, name = id, repo, isBuiltIn, why, isFinal = false } = one;
  const { remove, isRemoving, failed } = useRemovingLibrary(onRemoved);
  const more = useRefocus<HTMLSpanElement>(isRemoving);
  const last = { name: 'Remove library', asks: whetherToRemove(name), onChoose: () => remove({ library: id }) };
  return (
    <ExtensionSection
      ref={ref}
      title={name}
      more={
        !isBuiltIn && (
          <span ref={more}>
            <More name={name} deeds={[]} last={[last]} off={isRemoving} />
          </span>
        )
      }
      under={
        <span className="text-soft">
          <Facts
            all={[
              <WebLink key="repo" href={repo}>
                {repo.replace('https://', '')}
              </WebLink>,
              isRemoving ? deedOf.leave.running : undefined,
            ]}
          />
        </span>
      }
      first={first}
    >
      <LibraryFailed failed={failed} why={isSaid ? undefined : why} canRetry={!isFinal} />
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

const whetherToRemove = (name: string) => (
  <>
    <p>Remove {name}?</p>
    <p className="text-soft">Installed extensions won’t be removed.</p>
  </>
);
