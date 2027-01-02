/** What is saved when somebody attaches files to a step. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import { type Attached as Event, type Files, newIn } from '#backend/files/attach.ts';
import type { Change } from '#backend/files/change.ts';
import { leftOutOf } from '#backend/files/left-out.ts';
import { contentsOf, printed } from '#backend/files/staged-files.ts';
import { whoOf } from '#backend/files/who.ts';
import { addressOf, attachedTo, withoutLinks } from '#backend/rules/files.ts';
import { isMaker } from '#backend/rules/makers.ts';
import { withInfo } from './file-info.ts';
import type { StepHere } from './step-called.ts';

/** What was in those of these files that are there. */
export function withContents(
  names: readonly string[],
  contents: Readonly<Record<string, string>>,
): Pick<Event, 'contents'> {
  const own = Object.entries(contents).filter(([path]) => names.includes(path));
  return own.length > 0 ? { contents: Object.fromEntries(own) } : {};
}

interface Attached {
  readonly event: Event;
  /** What it lists for the first time, with what is in it. */
  readonly fresh: ReturnType<typeof printed>;
  /** What gave way to a new file. */
  readonly removed: readonly string[];
  readonly leftOut: ReturnType<typeof leftOutOf>;
}

/** None when the step has all of them like this already. */
export function attachedBy(
  now: Before,
  own: StepHere,
  who: Parameters<typeof whoOf>[0],
  {
    fileInfo = {},
    files: wanted,
    removed,
  }: Pick<TakesOf<'attach'>, 'fileInfo'> & Pick<Attached, 'removed'> & { readonly files: Files },
  all: Change,
): Attached | undefined {
  const { saved, step, key } = own;
  const { files: said, copies, told } = withInfo(own, wanted, fileInfo, all);
  // They can have changed what is in it, and then it is also theirs
  const isMade = isMaker(now.setup.users, step.made?.attached ?? [], whoOf(who).by);
  const contents = contentsOf(saved, [...attachedTo(said).map(addressOf), ...removed], all);
  const files = isMade ? newIn(said, step, contents) : said;
  const added = attachedTo(files);
  if (added.length === 0 && removed.length === 0) return undefined;
  const names = added.map(addressOf);
  const kept = names.filter((one) => !told.has(one));
  return {
    event: {
      what: 'attached',
      who,
      step: key,
      ...files,
      ...(removed.length > 0 && { removed }),
      ...withContents([...names, ...removed], contents),
    },
    fresh: [...printed(saved, withoutLinks(added), all), ...copies],
    removed,
    leftOut: leftOutOf(saved, key, new Set(kept)),
  };
}
