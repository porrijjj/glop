import { useId, useState, type MouseEvent, type ReactNode, type Ref } from 'react';
import { Button, type ButtonProps } from './button.tsx';
import { Panel, useOpen } from './panel.tsx';
import { useGoing, type Does } from './press.tsx';
import { start, walk } from './walk.ts';

interface Props {
  name: ReactNode;
  /** What it is for, in its own words, on one line. */
  says?: ReactNode;
  /** Small facts about it. */
  quiet?: ReactNode;
  /** What went wrong with it, or what to know, in the place where it happened. */
  notice?: ReactNode;
  /** The one button for what somebody would do with it now, and `More` for the rest. */
  children?: ReactNode;
  ref?: Ref<HTMLLIElement> | undefined;
}

/** Something with a name in a list that is only read, with what can be done with it at the end of its row. It stands in `Entries`. */
export const Entry = ({ name, says, quiet, notice, children, ref }: Props) => (
  <Line ref={ref}>
    <div className="entry">
      <div className="grid min-w-0 gap-1">
        <span className="font-2 wrap-anywhere">{name}</span>
        {says !== undefined && <span className="cut-short">{says}</span>}
        {quiet !== undefined && <span className="text-1 wrap-anywhere text-soft">{quiet}</span>}
      </div>
      {children !== undefined && <span className="flex items-center gap-2">{children}</span>}
    </div>
    {notice}
  </Line>
);

/** One that is no more than its own words, or whatever else stands between two lines of the list. */
export const Line = ({ ref, children }: Pick<Props, 'ref' | 'children'>) => (
  <li ref={ref} className="grid gap-3 border-line py-3 text-2 not-first:border-t first:pt-0 last:pb-0">
    {children}
  </li>
);

/** The list around them. In little room, what can be done stands under each. */
export const Entries = ({ children }: { children?: ReactNode }) => (
  <div className="entries">
    <ul>{children}</ul>
  </div>
);

interface Deed {
  name: string;
  /** A website that it opens beside Glopper. */
  href?: string;
  onChoose?: Does;
  /** What it asks before it does that. */
  asks?: ReactNode;
}

interface MoreProps {
  /** What all of it is about. */
  name: string;
  /** With none of either there are no dots. */
  deeds: readonly Deed[];
  /** Those that take something away, so they stand under a line. */
  last?: readonly Deed[];
  off?: boolean;
  look?: ButtonProps['look'];
}

const NONE: readonly never[] = [];

const ROW =
  'flex min-h-control-2 w-full cursor-pointer items-center rounded-2 px-2 text-left whitespace-nowrap outline-none hover:bg-sunk focus-visible:bg-sunk';

/** What else can be done with it, behind three dots at the end of its row. */
export function More({ name, deeds, last = NONE, off = false, look = 'plain' }: MoreProps) {
  const id = useId();
  const { open, onToggle, onBeforeToggle } = useOpen();
  const [asking, setAsking] = useState<Deed>();
  const { isGoing, follow } = useGoing();
  if (deeds.length === 0 && last.length === 0) return null;
  return (
    <>
      <Button
        look={look}
        icon="more"
        label="More actions"
        off={off}
        going={isGoing}
        opens={{ id, kind: 'menu', open }}
      />
      <Panel
        id={id}
        label={asking?.name ?? name}
        kind={asking ? 'dialog' : 'menu'}
        place="hangs-end"
        open={open}
        onBeforeToggle={onBeforeToggle}
        onToggle={(event) => {
          onToggle(event);
          if (event.newState === 'open') start(event.currentTarget);
          else setAsking(undefined);
        }}
        {...(!asking && { onKeyDown: walk })}
      >
        {asking ? (
          <Question deed={asking} follow={follow} />
        ) : (
          <>
            {deeds.map((deed) => (
              <Row key={deed.name} deed={deed} ask={setAsking} follow={follow} />
            ))}
            {deeds.length > 0 && last.length > 0 && <hr className="my-1 border-line" />}
            {last.map((deed) => (
              <Row key={deed.name} deed={deed} ask={setAsking} follow={follow} />
            ))}
          </>
        )}
      </Panel>
    </>
  );
}

type Follow = ReturnType<typeof useGoing>['follow'];

const closeThen = (then: Does | undefined, follow: Follow) => (event: MouseEvent<HTMLElement>) => {
  event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
  follow(then?.());
};

function Row({ deed, ask, follow }: { deed: Deed; ask: (deed: Deed) => void; follow: Follow }) {
  const { name, href, onChoose, asks } = deed;
  const same = { role: 'menuitem', tabIndex: -1, className: ROW, children: name };
  if (href !== undefined)
    return (
      <a href={href} target="_blank" rel="noreferrer" title={href} onClick={closeThen(onChoose, follow)} {...same} />
    );
  return (
    <button type="button" onClick={asks === undefined ? closeThen(onChoose, follow) : () => ask(deed)} {...same} />
  );
}

const focus = (box: HTMLElement | null) => box?.focus();

/** The focus goes to its words and not to its button, or holding Enter would answer it too. */
const Question = ({ deed: { name, asks, onChoose }, follow }: { deed: Deed; follow: Follow }) => (
  <div ref={focus} tabIndex={-1} className="grid justify-items-start gap-2 p-2 whitespace-normal outline-none">
    {asks}
    <Button onClick={closeThen(onChoose, follow)}>{name}</Button>
  </div>
);
