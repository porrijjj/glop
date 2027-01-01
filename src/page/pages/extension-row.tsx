/**
 * The row of an extension, wherever one is listed. It alone decides which sentence stands under it and what can be pressed, so
 * none says two at once or offers what can't work.
 */
import { useEffect, type ReactNode, type Ref } from 'react';
import type { Doing, Failure } from '#page/data/failure.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entry, More } from '#page/pieces/entry.tsx';
import { Problems } from '#page/pieces/notice.tsx';
import type { Asks } from '#page/pieces/prompt.tsx';
import { useRefocus } from '#page/pieces/refocus.ts';
import { Facts } from './facts.tsx';

export interface Deed {
  does: Doing;
  name: string;
  look?: 'main';
  onChoose: () => void;
  /** What it asks before it does that. */
  asks?: Asks | undefined;
}

interface Props {
  name: string;
  says?: string | undefined;
  facts?: readonly ReactNode[];
  /** What is known to be wrong. A failure takes its place, since that is newer. */
  problems?: readonly string[];
  /** What went wrong, the newest first. Only that shows, and what can never work stays away for all of them. */
  failures: readonly (Failure | undefined)[];
  /** What goes on with it right now. */
  running: Doing | undefined;
  /** Whether nothing else can be done with it meanwhile. */
  isBusy: boolean;
  /** Only what can work as far as Glopper knows. The first is the button, and the others stand behind the dots. */
  deeds: readonly Deed[];
  links: readonly { name: string; href: string }[];
  /** What takes it away. */
  last?: readonly Deed[];
  /** In the place of the button when there is none. */
  instead?: ReactNode;
  ref?: Ref<HTMLLIElement>;
}

/** Whether it can still work after what went wrong. */
export const canWork = (failure: Failure | undefined, does: Doing) =>
  !(failure?.isFinal === true && failure.of === does);

const NONE: readonly never[] = [];

type Own = Pick<Props, 'problems' | 'failures' | 'deeds' | 'last'>;

/** The one thing it says, and what is left that can still work. */
export function leftOf({ problems = NONE, failures, deeds, last = NONE }: Own) {
  const canStill = ({ does }: Deed) => failures.every((failure) => canWork(failure, does));
  const [first, ...others] = deeds.filter(canStill);
  const newest = failures.find((one) => one !== undefined);
  return {
    wrong: newest ? [newest.why] : problems,
    first,
    others,
    last: last.filter(canStill),
  };
}

export function ExtensionRow({ name, says, facts = NONE, isBusy, running, ...rest }: Props) {
  const { links, instead, ref } = rest;
  const { wrong, first, others, last } = leftOf(rest);
  const isFirst = running !== undefined && first?.does === running;
  const isBehind = [...others, ...last].some(({ does }) => does === running);
  const buttons = useRefocus<HTMLSpanElement>(isBusy);
  const failed = rest.failures.some((one) => one !== undefined);
  // What went wrong stands under the row, which can be past the edge of the window for whoever pressed it
  useEffect(() => {
    const own = buttons.current;
    if (failed && !isBusy && own?.contains(document.activeElement) === true)
      own.closest('li')?.scrollIntoView({ block: 'nearest' });
  }, [failed, isBusy, buttons]);
  return (
    <Entry
      ref={ref}
      name={name}
      says={says}
      quiet={<Facts all={facts} />}
      notice={wrong.length > 0 && <Problems problems={wrong} />}
    >
      <span ref={buttons} className="contents">
        {first ? (
          <Button look={first.look ?? 'usual'} off={isBusy && !isFirst} going={isFirst} onClick={first.onChoose}>
            {first.name}
          </Button>
        ) : (
          instead
        )}
        <More name={name} off={isBusy} going={isBehind} deeds={[...others, ...links]} last={last} />
      </span>
    </Entry>
  );
}
