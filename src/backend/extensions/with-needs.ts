/** The extensions on this computer, each with what it uses of those that it needs, or with why nobody can use it without them. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import { isInEvery } from '#backend/files/needs.ts';
import { isOlder } from '#backend/files/version.ts';
import { together } from '#backend/rules/graph.ts';
import { allOf } from '#backend/rules/lists.ts';
import { readWith } from './installed.ts';

type Extension = InstalledExtension;

/** Why one that it needs won't do. None for one that will. */
export function whyLacking(
  { name }: Pick<Extension, 'name'>,
  { id, version }: Extension['needs'][number],
  found: Extension | undefined,
): string | undefined {
  if (!found) return `${name} needs extension ${id} ${version} or newer, which isn’t installed. Install it first.`;
  if (found.why !== undefined) return `${name} needs ${found.name}, which can’t be used: ${found.why}`;
  return found.version !== undefined && isOlder(found.version, version)
    ? `${name} needs ${found.name} ${version} or newer, and you have ${found.version}. Update ${found.origin === 'Glopper' ? 'Glopper' : found.name} first.`
    : undefined;
}

/** Why none of these can be used, since each waits for another one of them. */
export const whyLoop = (all: readonly Pick<Extension, 'name'>[]): string =>
  `${allOf(all.map(({ name }) => name))} need each other, so they cannot be used. Contact their authors.`;

/** Those that need each other together, each group after all that it needs. */
function groupsOf(all: readonly Extension[]): string[][] {
  const ids = new Set(all.map(({ id }) => id));
  return together(new Map(all.map(({ id, needs }) => [id, needs.map((one) => one.id).filter((to) => ids.has(to))])));
}

/** What it says about the names of others is only right once those are known. */
const without = (one: Extension, why: string): Extension => ({ ...one, why, problems: [], stopping: [], wrong: [] });

/** Gives them in the same order. Each is read again only when it or one that it needs isn't the same any more. */
export function withNeeds(): (all: readonly Extension[]) => readonly Extension[] {
  const made = new WeakMap<Extension, { readonly by: readonly unknown[]; readonly now: Extension }>();
  const kept = (one: Extension, by: readonly unknown[], make: () => Extension): Extension => {
    const before = made.get(one);
    if (before?.by.length === by.length && before.by.every((its, at) => its === by[at])) return before.now;
    const now = make();
    made.set(one, { by, now });
    return now;
  };
  return (all) => {
    const done = new Map(all.map((one) => [one.id, one]));
    for (const group of groupsOf(all)) {
      const some = group.flatMap((id) => done.get(id) ?? []);
      for (const one of some) {
        if (one.needs.length === 0 || one.why !== undefined) continue;
        const others = one.needs.map(({ id }) => done.get(id));
        const [lacking] = one.needs.flatMap((need, at) => whyLacking(one, need, others[at]) ?? []);
        const why = some.length > 1 ? whyLoop(some) : lacking;
        const known = others.filter((other) => other !== undefined);
        const now = kept(one, why === undefined ? known : [why], () =>
          why === undefined ? readWith(one, known) : without(one, why),
        );
        done.set(one.id, now);
      }
    }
    return all.map((one) => done.get(one.id) ?? one);
  };
}

/**
 * One of these that has to go before this one. Never one that this one needs as well, since neither could ever go then, and none
 * for one that every project has, since it stays there for all.
 */
export function goesBefore(all: readonly Extension[], id: string): Extension | undefined {
  if (all.some((one) => one.id === id && isInEvery(one))) return undefined;
  const own = groupsOf(all).find((group) => group.includes(id)) ?? [];
  return all.find((one) => !own.includes(one.id) && one.needs.some((its) => its.id === id));
}
