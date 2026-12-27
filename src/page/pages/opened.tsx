/** What each kind of link opens in the popup. */
import type { Link } from '#page/data/address.ts';
import { useProject } from '#page/data/project.ts';
import { FileOver } from './file-over.tsx';
import { PartOver } from './part-over.tsx';
import { HereContext } from './popup-size.ts';
import { RecordOver } from './record-over.tsx';
import { Settings } from './settings.tsx';

interface Props {
  link: Link;
  before: Link | undefined;
  title: string;
  /** Told once what is as high as all it holds is there. */
  onHere: () => void;
}

export function Opened({ link, before, title, onHere }: Props) {
  const { id } = useProject();
  if (link.kind === 'settings') return <Settings tab={link.tab} before={before} title={title} project={id} />;
  if (link.kind === 'file') return <FileOver link={link} before={before} title={title} />;
  if (link.kind === 'part') return <PartOver link={link} before={before} title={title} />;
  return (
    <HereContext value={onHere}>
      <RecordOver link={link} before={before} title={title} />
    </HereContext>
  );
}
