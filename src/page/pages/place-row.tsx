/** A row of a menu at the top of the page. */
import type { MouseEvent } from 'react';
import { Icon } from '#page/pieces/icon.tsx';
import type { IconName } from '#page/pieces/icons.ts';
import { Press, usePress, type Does } from '#page/pieces/press.tsx';

const ROW = 'flex min-h-control-2 items-center gap-2 rounded-2 px-2 py-1';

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
}

/** One place to go to. It is a link, so it can also open beside this page. */
export function PlaceRow({ name, icon, under, href, isOpen = false, onGo }: Props) {
  const { press, looks } = usePress(onGo);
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
