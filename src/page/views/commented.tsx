import type { Comment } from '#calls/shapes/activity.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { placeOver, toAddress, usePlace, withLink, type Link } from '#page/data/address.ts';
import { memory } from '#page/data/memory.ts';
import { useProject } from '#page/data/project.ts';
import type { Shown } from './facts.tsx';
import { aboutFile, Said } from './said.tsx';

interface Props {
  shown: Shown;
  record: RecordId;
  comment: Comment;
  chosen: string | undefined;
}

/** A comment in the log of its record. One about a file names it, and that opens the file with this comment beside it. */
export function Commented({ shown, record, comment, chosen }: Props) {
  const { id: project } = useProject();
  const place = usePlace();
  const { id, file } = comment;
  const said = { shown, record, comment, chosen };
  if (!file) return <Said {...said} facts={[]} />;
  const { path, name: called, step } = file;
  const link: Link = { kind: 'file', path, record, step };
  const choose = () => {
    const there = placeOver(link);
    memory.side.remember(project, there, 'comments');
    memory.chosen.remember(project, there, id);
  };
  const name = (
    <a href={toAddress(withLink(place, link))} onClick={choose} className="hover:underline">
      {called}
    </a>
  );
  // Whether the file has changed since is said beside it
  const facts = [{ id: 'file', value: name }, ...aboutFile({ file })];
  return <Said {...said} facts={facts} />;
}
