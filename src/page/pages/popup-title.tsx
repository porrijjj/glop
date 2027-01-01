/** The row at the top of a popup: the way back, the title, what can be done, and Close. */
import type { ReactNode } from 'react';
import { closeLink, type Link } from '#page/data/address.ts';
import { useRecord } from '#page/data/record.ts';
import { Button } from '#page/pieces/button.tsx';

export const SETTINGS = 'Settings';

interface Props {
  id: string;
  before: Link | undefined;
  children: ReactNode;
  /** Beside the title, such as how far a part is. */
  beside?: ReactNode;
  /** Rows of tabs come next, so it has no line of its own. */
  open?: boolean;
  /** Where the buttons of a file go. */
  buttons?: ReactNode;
  /** Right before Close. */
  end?: ReactNode;
}

export const PopupTitle = ({ id, before, children, beside, open = false, buttons, end }: Props) => (
  <header
    className={`popup-title flex flex-none items-center ${open ? 'min-h-title' : 'title-row border-b border-line'}`}
  >
    {before && (
      <span className="popup-corner title-back">
        <Back to={before} />
      </span>
    )}
    <h2 id={id} className="wrap-anywhere">
      {children}
    </h2>
    {beside}
    {buttons}
    <span className={`popup-corner ${buttons === undefined ? 'ml-auto' : '-ml-3'}`}>
      {end}
      <Button look="plain" label="Close" icon="close" first={!before} onClick={closeLink} />
    </span>
  </header>
);

function Back({ to }: { to: Link }) {
  const { name } = useNamed(to);
  const label = name === undefined ? 'Back' : `Back to ${name}`;
  return <Button look="plain" label={label} icon="left" first onClick={closeLink} />; // it takes away what is on top
}

/** What a link opens is called, and whether it isn't there any more. */
export function useNamed(link: Link) {
  const { data, error } = useRecord('record' in link ? link.record : undefined);
  if (link.kind === 'settings') return { name: SETTINGS, gone: false };
  if (link.kind === 'file') return { name: link.path.split('/').at(-1), gone: false };
  if (error) return { name: undefined, gone: true };
  if (link.kind === 'record') return { name: data?.row.name, gone: false };
  const step = data?.workflow?.steps.find(({ id }) => id === link.step);
  return { name: data?.workflow?.parts.find(({ id }) => id === step?.part)?.name, gone: Boolean(data) && !step };
}
