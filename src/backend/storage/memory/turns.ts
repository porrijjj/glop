/** Who may change a project in memory, and what they can do with it. */
import { createHash } from 'node:crypto';
import { newId } from '#backend/files/ids.ts';
import { isListable } from '#backend/files/inside.ts';
import type { Line, Turn } from '#backend/files/turn.ts';
import {
  alreadyThere,
  changedMeanwhile,
  type Copy,
  isOther,
  noFolder,
  NotSaved,
  type ReadyCopy,
  refusedAt,
  type Write,
} from '#backend/files/write.ts';
import { foldersTo } from '#backend/storage/disk/walk.ts';
import type { Kept } from './kept.ts';
import { late } from './late.ts';
import { contentAt } from './real.ts';

export const sha256Of = (content: Buffer): string => createHash('sha256').update(content).digest('hex');

export function copyFirst(kept: Kept, source: string): ReadyCopy {
  const content = contentAt(kept, source);
  if ('code' in content) throw refusedAt(source, content);
  const name = newId();
  kept.ready.set(name, content);
  const drop = () => {
    kept.ready.delete(name);
  };
  return { name, sha256: sha256Of(content), drop: late(drop) };
}

function copied(kept: Kept, { source, sha256, ready }: Copy): Buffer {
  const content = ready === undefined ? contentAt(kept, source) : kept.ready.get(ready);
  if (!content) throw changedMeanwhile(source);
  if ('code' in content) throw refusedAt(source, content);
  if (sha256Of(content) !== sha256) throw changedMeanwhile(source);
  return content;
}

function refuseBlocked(kept: Kept, place: string): void {
  if (!isListable(place)) throw new NotSaved(`Nothing was saved because ${place} is outside the project`);
  const file = foldersTo(place)
    .slice(0, -1)
    .find((one) => kept.files.has(one));
  if (file !== undefined) throw noFolder(file);
}

/** It goes on to the end without a stop, so nobody ever sees half of it. */
function save(kept: Kept, copies: readonly Copy[], writes: readonly Write[]): void {
  for (const { place, before, isMade } of writes) {
    const now = kept.files.get(place)?.content;
    if (now ? before?.equals(now) === true : before === undefined) continue;
    throw isMade === true ? alreadyThere(place) : changedMeanwhile(place);
  }
  for (const { place } of [...copies, ...writes]) refuseBlocked(kept, place);
  const taken = copies.find(({ place }) => kept.files.has(place));
  if (taken) throw changedMeanwhile(taken.place);
  const all = copies.map((one) => [one.place, copied(kept, one)] as const);
  for (const [place, content] of all) kept.put(place, content);
  for (const write of writes) if (isOther(write)) kept.put(write.place, Buffer.from(write.content));
}

const turnWith = (kept: Kept): Turn => ({
  changes: kept.changes,
  settle: late(() => false), // nothing is ever left halfway
  save: late((copies: readonly Copy[], writes: readonly Write[]) => {
    save(kept, copies, writes);
  }),
  letGo: late((isChanged: boolean) => {
    if (isChanged) kept.changes += 1;
    kept.isTaken = false;
  }),
});

export function lineFor(kept: Kept): Line {
  const line: Line = {
    take: late(() => {
      kept.next ??= line;
      if (kept.next !== line || kept.isTaken)
        throw new NotSaved('Nothing was saved because another program is changing the project', { isBusy: true });
      kept.next = undefined;
      kept.isTaken = true;
      return turnWith(kept);
    }),
    leave: late(() => {
      if (kept.next === line) kept.next = undefined;
    }),
  };
  return line;
}
