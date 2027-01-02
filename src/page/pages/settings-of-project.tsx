/** The tabs of Settings about the open project. Without one they aren't there. */
import type { ComponentProps } from 'react';
import { Extensions } from './settings-extensions.tsx';
import { Folders } from './settings-folders.tsx';
import { Programs } from './settings-programs.tsx';

export const OF_PROJECT = [
  { id: 'extensions', name: 'Extensions', apart: true },
  { id: 'folders', name: 'Folders' },
  { id: 'programs', name: 'Programs' },
];

interface Props extends ComponentProps<typeof Extensions> {
  open: string;
}

export const OfProject = ({ open, ...its }: Props) => (
  <>
    {open === 'extensions' && <Extensions {...its} />}
    {open === 'folders' && <Folders project={its.project} />}
    {open === 'programs' && <Programs project={its.project} />}
  </>
);
