import { useId, useState, type MouseEvent, type ReactNode, type Ref } from 'react';
import { Button } from './button.tsx';
import type { IconName } from './icons.ts';
import { Loading } from './loading.tsx';
import { Panel, useOpen } from './panel.tsx';
import { start, walk } from './walk.ts';

interface Props {
  name: string;
  /** What it is for, in its own words, on one line. */
  says?: string | undefined;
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
  <li ref={ref} className="grid gap-3 border-line py-3 text-2 not-first:border-t first:pt-0 last:pb-0">
    <div className="entry">
      <div className="grid min-w-0 gap-1">
        <span className="font-2 wrap-anywhere">{name}</span>
        {says !== undefined && <span className="cut-short">{says}</span>}
        {quiet !== undefined && <span className="text-1 wrap-anywhere text-soft">{quiet}</span>}
      </div>
      {children !== undefined && <span className="flex items-center gap-2">{children}</span>}
    </div>
    {notice}
  </li>
);

interface EntriesProps {
  loading?: boolean;
  /** What is coming. */
  icon?: IconName;
  children?: ReactNode;
}

/** The list around them, with room for the ring until they are there. In little room, what can be done stands under each. */
export const Entries = ({ loading = false, icon = 'list', children }: EntriesProps) => (
  <div className={`entries relative ${loading ? 'min-h-ring' : ''}`}>
    <ul>{children}</ul>
    <Loading loading={loading} icon={icon} clear />
  </div>
);

interface Deed {
  name: string;
  /** A website that it opens beside Glopper. */
  href?: string;
  onChoose?: () => void;
  /** What it asks before it does that. */
  asks?: ReactNode;
}

interface MoreProps {
  /** What all of it is about. */
  name: string;
  /** The last one takes something away, so it stands under a line. None of them has no dots either. */
  deeds: readonly Deed[];
  last?: Deed | undefined;
  off?: boolean;
}

const ROW =
  'flex min-h-control-2 w-full cursor-pointer items-center rounded-2 px-2 text-left whitespace-nowrap outline-none hover:bg-sunk focus-visible:bg-sunk';

/** What else can be done with it, behind three dots at the end of its row. */
export function More({ name, deeds, last, off = false }: MoreProps) {
  const id = useId();
  const { open, onToggle, onBeforeToggle } = useOpen();
  const [asking, setAsking] = useState<Deed>();
  if (deeds.length === 0 && !last) return null;
  return (
    <>
      <Button look="plain" icon="more" label="More actions" off={off} opens={{ id, kind: 'menu', open }} />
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
          <Question deed={asking} />
        ) : (
          <>
            {deeds.map((deed) => (
              <Row key={deed.name} deed={deed} ask={setAsking} />
            ))}
            {deeds.length > 0 && last && <hr className="my-1 border-line" />}
            {last && <Row deed={last} ask={setAsking} />}
          </>
        )}
      </Panel>
    </>
  );
}

const closeThen = (then: (() => void) | undefined) => (event: MouseEvent<HTMLElement>) => {
  event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
  then?.();
};

function Row({ deed, ask }: { deed: Deed; ask: (deed: Deed) => void }) {
  const { name, href, onChoose, asks } = deed;
  const same = { role: 'menuitem', tabIndex: -1, className: ROW, children: name };
  if (href !== undefined)
    return <a href={href} target="_blank" rel="noreferrer" title={href} onClick={closeThen(onChoose)} {...same} />;
  return <button type="button" onClick={asks === undefined ? closeThen(onChoose) : () => ask(deed)} {...same} />;
}

const focus = (box: HTMLElement | null) => box?.focus();

/** The focus goes to its words and not to its button, or holding Enter would answer it too. */
const Question = ({ deed: { name, asks, onChoose } }: { deed: Deed }) => (
  <div ref={focus} tabIndex={-1} className="grid justify-items-start gap-2 p-2 whitespace-normal outline-none">
    {asks}
    <Button onClick={closeThen(onChoose)}>{name}</Button>
  </div>
);
