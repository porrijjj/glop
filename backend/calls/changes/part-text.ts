/** What a part of an asset says about itself. */
import { isCalled } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Part } from '#backend/files/formats.ts';
import { stagesOf } from '#backend/rules/area.ts';
import type { assetGoingOn } from './asset-here.ts';
import { choose } from './choose.ts';
import { stageCalled } from './step-called.ts';

export type GoingOn = ReturnType<typeof assetGoingOn>;

/** The ID of the one with this name among all that an asset has or had. One that got another name since is another part. */
export const idCalled = (every: ReadonlyMap<string, Part>, called: string): string | undefined =>
  Array.from(every).find(([, { name }]) => isCalled(called, { id: name, name }))?.[0];

/** The part somebody means. */
export function partCalled({ saved: { parts, text } }: GoingOn, called: string): { id: string; text: Part } {
  const all = Array.from(parts, ([id, part]) => ({ id, name: part.name, text: part }));
  return choose(all, called, `a part of ${text.name}`);
}

/** Refuses a name that another part has, since nobody could tell them apart. */
export function refuseTwice({ saved: { parts, text } }: GoingOn, name: string, own?: string): void {
  const other = Array.from(parts).find(([id, one]) => id !== own && isCalled(name, { id, name: one.name }));
  if (other) throw new Refused(`${text.name} has a part ${other[1].name} already`);
}

/** The steps of a part with these stages, in the order they are done. One that was there keeps what is planned for it. */
export function stepsWith(
  now: Now,
  own: GoingOn,
  called: readonly string[],
  before: Part['steps'] = [],
): Part['steps'] {
  const stages = new Set(called.map((stage) => stageCalled(now, own, stage)));
  return stagesOf(own.here.area, own.saved.text.type)
    .filter(({ id }) => stages.has(id))
    .map(({ id: stage }) => before.find((one) => one.stage === stage) ?? { stage });
}
