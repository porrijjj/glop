/** All comments on a file beside it, each with the number of its pin, and the box for a new one above them. */
import { useEffect, type Ref } from 'react';
import type { Comment } from '#calls/shapes/activity.ts';
import type { FileTypeId } from '#calls/shapes/ids.ts';
import { useRefocus } from '#page/pieces/refocus.ts';
import { PinButton } from '#page/pieces/spots.tsx';
import type { Aim } from './aim.ts';
import { NewComment } from './new-comment.tsx';
import { saySpot } from './spot-words.ts';
import { numbered, type Talk } from './talk.ts';

interface Props {
  type: FileTypeId | null;
  talk: Talk;
  aim: Aim;
  /** The names of the movements of a model. */
  clips: readonly string[];
}

export function Comments({ type, talk, aim, clips }: Props) {
  const all = numbered(talk.comments);
  const open = all.filter(({ comment }) => !comment.resolved);
  const resolved = all.filter(({ comment }) => comment.resolved);
  const { chosen } = aim;
  // One that is resolved goes to the others, and what had the focus in it is gone
  const line = useRefocus<HTMLLIElement>(resolved.some(({ comment }) => comment.id === chosen));
  useEffect(() => {
    if (chosen !== undefined) line.current?.scrollIntoView({ block: 'nearest' });
  }, [chosen, line]);
  const draw = ({ comment, number }: (typeof all)[number]) => (
    <Line key={comment.id} ref={comment.id === chosen ? line : undefined} {...{ comment, number, talk, aim, clips }} />
  );
  return (
    <div className="grid content-start gap-3 px-4 py-3">
      {talk.add && <NewComment type={type} talk={talk} aim={aim} clips={clips} />}
      {open.length > 0 ? <ol>{open.map(draw)}</ol> : <p className="text-soft">No open comments.</p>}
      {resolved.length > 0 && (
        <details open={resolved.some(({ comment }) => comment.id === chosen)}>
          <summary className="cursor-pointer">{resolved.length} resolved</summary>
          <ol>{resolved.map(draw)}</ol>
        </details>
      )}
    </div>
  );
}

interface LineProps extends Pick<Props, 'talk' | 'aim' | 'clips'> {
  comment: Comment;
  number: string;
  ref: Ref<HTMLLIElement> | undefined;
}

function Line({ ref, comment, number, talk, clips, aim: { chosen, choose } }: LineProps) {
  const { id, text = '', resolved, file } = comment;
  const isChosen = id === chosen;
  return (
    <li ref={ref} className={`comment-line border-t border-line py-3 ${isChosen ? 'bg-sunk' : ''}`}>
      <PinButton pin={{ id, number, text, resolved, spot: file?.spot ?? {} }} chosen={isChosen} choose={choose} />
      {talk.draw(comment, saySpot(file?.spot, clips))}
    </li>
  );
}
