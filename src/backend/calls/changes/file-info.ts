import { Refused } from '#backend/cache/refused.ts';
import type { Change } from '#backend/files/change.ts';
import type { Files } from '#backend/files/attach.ts';
import { saying } from '#backend/files/info.ts';
import { addressOf, withoutLinks } from '#backend/rules/files.ts';
import { joined } from '#backend/rules/lists.ts';
import type { FileInfo } from '#calls/shapes/files.ts';
import { ownPathCalled } from './choose.ts';
import type { StepHere } from './step-called.ts';

/** The files somebody attaches, with what they say about them. Also gives the copies of licenses that they name, and which files that was about. */
export function withInfo(
  own: Pick<StepHere, 'saved' | 'work' | 'ever'>,
  files: Files,
  info: Readonly<Record<string, FileInfo>>,
  all: Change,
) {
  const paths = [...(files.files ?? []), ...(files.supporting ?? [])].map(addressOf);
  const told = Object.entries(info).map(([called, one]) => {
    const path = ownPathCalled(paths, own.saved.folder ?? '', called);
    if (path === undefined) throw new Refused(`${called} is not one of the files you attach. Use ${joined(paths)}`);
    return [path, one] as const;
  });
  const infos = new Map(told);
  const said = saying(own, files, infos, all);
  return { files: said.files, copies: withoutLinks(said.copies), told: new Set(infos.keys()) };
}
