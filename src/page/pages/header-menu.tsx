/** A name at the top of the page that opens the others there are. */
import { useId, type ReactNode } from 'react';
import { Button } from '#page/pieces/button.tsx';
import { Icon } from '#page/pieces/icon.tsx';
import type { IconName } from '#page/pieces/icons.ts';
import { Panel, useOpen } from '#page/pieces/panel.tsx';

interface Props {
  name: string;
  icon?: IconName;
  /** What a screen reader says it does. */
  does: string;
  /** What is in it. */
  label: string;
  children: ReactNode;
}

export function HeaderMenu({ name, icon, does, label, children }: Props) {
  const id = useId();
  const panel = useOpen();
  return (
    <span className="-mx-hair flex min-w-0">
      <Button look="plain" {...(icon !== undefined && { icon })} opens={{ id, kind: 'dialog', open: panel.open }}>
        <span className="truncate">{name}</span>
        <span className="sr-only">, {does}</span>
        <Icon name="down" size={1} className="text-soft" />
      </Button>
      <Panel id={id} label={label} kind="dialog" {...panel}>
        <nav aria-label={label} className="font-2">
          {children}
        </nav>
      </Panel>
    </span>
  );
}
