/** The row at the top of a popup: the way back, the title, what can be done, and Close. */
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { closeLink, type Link } from '#page/data/address.ts';
import { useConnection } from '#page/data/connection.ts';
import { useProject } from '#page/data/project.ts';
import { Button } from '#page/pieces/button.tsx';

interface Props {
  id: string;
  before: Link | undefined;
  children: ReactNode;
  /** Where the buttons of a file go. */
  buttons?: ReactNode;
}

export const PopupTitle = ({ id, before, children, buttons }: Props) => (
  <header className="popup-title flex flex-none items-center border-b border-line">
    {before && (
      <span className="popup-corner">
        <Back to={before} />
      </span>
    )}
    <h2 id={id} className="wrap-anywhere">
      {children}
    </h2>
    {buttons}
    <span className={`popup-corner ${buttons === undefined ? 'ml-auto' : '-ml-3'}`}>
      <Button look="plain" label="Close" icon="close" onClick={closeLink} />
    </span>
  </header>
);

function Back({ to }: { to: Link }) {
  const { name } = useNamed(to);
  const label = name === undefined ? 'Back' : `Back to ${name}`;
  return <Button look="plain" label={label} icon="left" onClick={closeLink} />; // it takes away what is on top
}

/** What a link opens is called, and whether it isn't there any more. */
export function useNamed(link: Link) {
  const { ask } = useConnection();
  const { id: project } = useProject();
  const asks = link.kind === 'file' ? undefined : link.record;
  const { data, error } = useQuery(
    ask.show.queryOptions({ project, name: asks ?? '' }, { enabled: asks !== undefined, meta: { told: true } }),
  );
  if (link.kind === 'file') return { name: link.path.split('/').at(-1), gone: false };
  if (error) return { name: undefined, gone: true };
  if (link.kind === 'record') return { name: data?.row.name, gone: false };
  const step = data?.asset?.steps.find(({ id }) => id === link.step);
  return { name: data?.asset?.parts.find(({ id }) => id === step?.part)?.name, gone: Boolean(data) && !step };
}
