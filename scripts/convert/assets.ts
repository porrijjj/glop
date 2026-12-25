/** Converts an asset. */
import type { AssetEvent } from '#backend/files/events.ts';
import type * as formats from '#backend/files/formats.ts';
import type { Happened } from '#backend/files/read.ts';
import { oldContentOf } from '#backend/answers/old-revisions.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import { AssetEvents } from './asset-events.ts';
import type { HandIns } from './hand-ins.ts';
import { assetId, eventId, type People } from './names.ts';
import type { OldAsset, OldRecordOfAsset, OldStep } from './old.ts';

const planOf = (steps: readonly OldStep[]) =>
  steps.map(({ stage, after, data }) => ({
    stage,
    ...(after && { after }),
    ...(data && { data }),
  })) as formats.Asset['steps'];

export interface Converted {
  readonly text: formats.Asset;
  readonly parts: ReadonlyMap<string, formats.Part>;
  readonly events: readonly Happened<AssetEvent>[];
  readonly left: number;
}

/** A fork names what it has of its origin. What isn't there as it was names a hand-in that nobody has. */
const inheritedFrom = (id: string, { fork, steps }: OldAsset, handIns: ReadonlyMap<string, HandIns>) =>
  Object.fromEntries(
    Object.entries(fork?.inherited ?? {}).map(([key, content]) => {
      const step = steps.find((one) => keyOf(one) === key);
      const isSame = step !== undefined && oldContentOf(step) === content;
      if (isSame && !step.files) return [key, null];
      return [key, (isSame ? handIns.get(key)?.now?.id : undefined) ?? eventId(id, key, 'inherited')];
    }),
  );

export function convertAsset(
  id: string,
  old: OldRecordOfAsset,
  type: Parameters<AssetEvents['whole']>[0],
  { epics, people }: { readonly epics: readonly string[]; readonly people: People },
): Converted {
  const { said } = old;
  const all = new AssetEvents(id, old, people);
  const handIns = all.whole(type);
  const { fork } = said;
  return {
    text: {
      type: wholeId(said.area, said.type),
      name: said.name,
      about: said.about ?? null,
      epics: [...epics],
      tags: [...(said.tags ?? [])],
      project_tags: [...(said.project_tags ?? [])],
      properties: {},
      steps: planOf(said.steps.filter((step) => step.part === undefined)),
      data: (said.data ?? null) as formats.Asset['data'],
      fork: fork
        ? {
            ...fork,
            origin: { ...fork.origin, id: assetId(`${said.area}.${fork.origin.id}`) },
            inherited: inheritedFrom(id, said, handIns),
          }
        : null,
    },
    parts: new Map(
      (said.parts ?? [])
        .toSorted((a, b) => (a.id < b.id ? -1 : 1))
        .map(({ id: part, name, parent }) => [
          part,
          {
            name,
            parent: parent ?? null,
            steps: planOf(said.steps.filter((step) => step.part === part)),
            deleted: false,
          },
        ]),
    ),
    events: all.events.inOrder(),
    left: all.left,
  };
}
