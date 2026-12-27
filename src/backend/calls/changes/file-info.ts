import { Refused } from '#backend/cache/refused.ts';
import type { Change } from '#backend/files/change.ts';
import type { Made } from '#backend/files/hand-in.ts';
import { saying } from '#backend/files/info.ts';
import { addressOf, withoutLinks } from '#backend/rules/files.ts';
import { joined } from '#backend/rules/lists.ts';
import type { FileInfo } from '#calls/shapes/files.ts';
import { ownPathCalled } from './choose.ts';
import type { StepHere } from './step-called.ts';

/** What somebody hands in, with what they say about its files. Also gives the copies of licenses that they name, and which files that was about. */
export function withInfo(
  own: Pick<StepHere, 'saved' | 'ever'>,
  made: Made,
  info: Readonly<Record<string, FileInfo>>,
  all: Change,
) {
  const paths = [...made.files, ...(made.attachments ?? [])].map(addressOf);
  const told = Object.entries(info).map(([called, one]) => {
    const path = ownPathCalled(paths, own.saved.folder ?? '', called);
    if (path === undefined) throw new Refused(`${called} is not in this hand-in. Available files: ${joined(paths)}`);
    return [path, one] as const;
  });
  const infos = new Map(told);
  const { copies, ...said } = saying(own, made, infos, all);
  return { ...said, copies: withoutLinks(copies), told: infos.keys() };
}
