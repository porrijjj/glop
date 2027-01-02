/** What each kind of link opens in the popup. */
import type { Link, LinkInProject } from '#page/data/address.ts';
import { FileOver } from './file-over.tsx';
import { PartOver } from './part-over.tsx';
import { HereContext } from './popup-size.ts';
import { RecordOver } from './record-over.tsx';
import { RunOver } from './run-over.tsx';

interface Props {
  link: LinkInProject;
  before: Link | undefined;
  title: string;
  /** Told once what is as high as all it holds is there. */
  onHere: () => void;
}

export function Opened({ link, before, title, onHere }: Props) {
  if (link.kind === 'file') return <FileOver link={link} before={before} title={title} />;
  if (link.kind === 'run') return <RunOver link={link} before={before} title={title} />;
  if (link.kind === 'part') return <PartOver link={link} before={before} title={title} />;
  return (
    <HereContext value={onHere}>
      <RecordOver link={link} before={before} title={title} />
    </HereContext>
  );
}
