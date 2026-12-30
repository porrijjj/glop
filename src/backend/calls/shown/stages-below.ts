/** The stages that a fork has from its origin, which can have some of them from below itself. */
import type { Now } from '#backend/cache/now.ts';
import type { Given } from '#calls/call.ts';
import type { show } from '#calls/show.ts';
import { savedStaged, type StagedHere } from './saved.ts';

type Below = NonNullable<NonNullable<Given<(typeof show)['gives']>['workflow']>['forkedFrom']>['stages'];

/** Up to the step it goes on from, and only those before its own. None from work of another type, whose stages mean something else. */
export function stagesBelow(now: Now, { here, saved, work: { forked_from: on } }: StagedHere): Below {
  const record = on && now.items.named(on.origin.id);
  const below = record && savedStaged(now, record);
  if (!on || !below || below.saved.stagedType !== saved.stagedType) return [];
  const { ids } = now.setup.collections;
  const all = here.types.get(saved.stagedType)?.stages.map(({ id }) => id) ?? [];
  const known = all.map((id) => ids.choice(here.extension.id, 'stage', id));
  const at = (stage = '') => all.indexOf(stage);
  const until = Math.min(at(on.stage), at(on.step.split('.').at(-1)) + 1);
  const own = (record.row.stages ?? []).map((row, i) =>
    Object.assign({}, row, { record: on.origin.id, started: below.stages[i]?.started ?? false }),
  );
  return [...stagesBelow(now, below), ...own].filter(({ id }) => known.findIndex((one) => one === id) < until);
}
