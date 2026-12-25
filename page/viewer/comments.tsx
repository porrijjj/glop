/** All comments on a file beside it, each with the number of its pin, and the box for a new one above them. */
import { useEffect, useRef, useState } from 'react';
import type { Comment } from '#calls/shapes/activity.ts';
import type { FileTypeId } from '#calls/shapes/ids.ts';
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
  const [hasAsked] = useState(talk.asks !== undefined);
  const all = numbered(talk.comments);
  const open = all.filter(({ comment }) => !comment.resolved);
  const resolved = all.filter(({ comment }) => comment.resolved);
  const draw = ({ comment, number }: (typeof all)[number]) => (
    <Line key={comment.id} comment={comment} number={number} talk={talk} aim={aim} clips={clips} />
  );
  return (
    <div className="grid content-start gap-3 px-4 py-3">
      {talk.add ? <NewComment type={type} talk={talk} aim={aim} clips={clips} starts={hasAsked} /> : talk.asks}
      {open.length > 0 ? <ol>{open.map(draw)}</ol> : <p className="text-soft">No open comments.</p>}
      {resolved.length > 0 && (
        <details open={resolved.some(({ comment }) => comment.id === aim.chosen)}>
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
}

function Line({ comment, number, talk, clips, aim: { chosen, choose } }: LineProps) {
  const { id, text = '', resolved, file } = comment;
  const isChosen = id === chosen;
  const line = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (isChosen) line.current?.scrollIntoView({ block: 'nearest' });
  }, [isChosen]);
  return (
    <li ref={line} className={`comment-line border-t border-line py-3 ${isChosen ? 'bg-sunk' : ''}`}>
      <PinButton pin={{ id, number, text, resolved, spot: file?.spot ?? {} }} chosen={isChosen} choose={choose} />
      {talk.draw(comment, saySpot(file?.spot, clips))}
    </li>
  );
}
