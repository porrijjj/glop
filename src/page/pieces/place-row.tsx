/** A row of a menu that leads somewhere, as at the top of the page. */
import type { MouseEvent } from 'react';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';
import { Press, usePress, type Does } from './press.tsx';

const ROW = 'ring-at-end flex min-h-control-2 items-center gap-2 rounded-2 px-2 py-1';

interface Props {
  name: string;
  icon?: IconName;
  /** What else to know, under its name. */
  under?: string | undefined;
  /** None when nobody can go there. */
  href: string | undefined;
  /** It is the one that is open. */
  isOpen?: boolean;
  /** What to do instead of following the link, unless somebody opens it beside this page. */
  onGo?: Does | undefined;
  /** What it does is on its way, also when something else than a press began it. */
  going?: boolean;
}

/** One place to go to. It is a link, so it can also open beside this page. */
export function PlaceRow({ name, icon, under, href, isOpen = false, onGo, going }: Props) {
  const { press, looks } = usePress(onGo, going);
  const words = (
    <>
      {icon !== undefined && <Icon name={icon} />}
      <span className="grid">
        <span className="truncate">{name}</span>
        {under !== undefined && <span className="text-1 font-1 wrap-anywhere text-soft">{under}</span>}
      </span>
    </>
  );
  if (href === undefined) return <span className={`${ROW} text-soft`}>{words}</span>;
  const go = (event: MouseEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (onGo) {
      event.preventDefault();
      press();
    } else event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
  };
  return (
    <a
      href={href}
      aria-current={isOpen ? 'page' : undefined}
      onClick={go}
      {...looks}
      className={`${ROW} hover:bg-sunk aria-[current]:bg-blue-wash aria-[current]:text-blue`}
    >
      {words}
    </a>
  );
}

/** Something to do, among the places. */
export const DoesRow = ({ name, onClick }: { name: string; onClick: Does }) => (
  <Press onClick={onClick} className={`${ROW} w-full cursor-pointer text-left hover:bg-sunk`}>
    {name}
  </Press>
);
