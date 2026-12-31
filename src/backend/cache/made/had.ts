/** Which files work ever had, so that other work can name them. */
import { filesIn } from '#backend/files/ever.ts';
import { goesThroughStages, type SavedStaged } from '#backend/files/read.ts';
import { addressOf, listedBy, otherFile, withoutLinks } from '#backend/rules/files.ts';
import { pathsIn } from '#backend/rules/info.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { StagedWork } from '#backend/rules/shapes.ts';
import { type Had, hadUsed } from '#backend/rules/uses.ts';
import type { OthersSaved } from './used.ts';

/** What can be named of a stage: what was listed at any time for it or one before it, and what these use themselves. */
export function hadBy(
  { id, events, folder = '' }: Pick<SavedStaged, 'id' | 'events' | 'folder'>,
  { steps }: StagedWork,
  stages: readonly { readonly id: string }[],
) {
  const named = Map.groupBy(
    events.flatMap((event) => ('step' in event ? { stage: event.step.split('.').at(-1), files: filesIn(event) } : [])),
    ({ stage }) => stage,
  );
  const paths = new Set<string>();
  const all = stages.map((stage, i): [string, Had[]] => {
    for (const { files } of named.get(stage.id) ?? []) for (const { path } of withoutLinks(files)) paths.add(path);
    const upTo = new Set(stages.slice(0, i + 1).map((one) => one.id));
    const used = hadUsed({ steps: steps.filter((step) => upTo.has(step.stage)) });
    return [stage.id, [...(paths.size > 0 ? [{ id, folder, paths: [...paths] }] : []), ...used]];
  });
  return new Map(all);
}

/**
 * Files of other work that a record names although that never had them. Whether the record still uses that work makes no
 * difference, and while nobody can read it, nobody can say.
 */
export function neverHad({ steps }: StagedWork, { record }: Pick<OthersSaved, 'record'>): string[] {
  /** The name of that work when it never had this file. */
  const without = ({ id, path }: NonNullable<ReturnType<typeof otherFile>>) => {
    const saved = record(id)?.value;
    const listed = saved && goesThroughStages(saved) ? saved.events.flatMap(filesIn) : [];
    return withoutLinks(listed).some((one) => one.path === path) ? undefined : saved?.text.name;
  };
  const all = steps.flatMap((step) =>
    listedBy(step).flatMap((file) =>
      pathsIn(file).flatMap((name) => {
        const other = otherFile(name);
        const its = other && without(other);
        if (its === undefined) return [];
        return `${keyOf(step)}: ${addressOf(file)} references ${other?.path}, which ${its} never had. Name another file`;
      }),
    ),
  );
  return [...new Set(all)];
}
