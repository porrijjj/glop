/** What can be done with a file. It stands in whatever is above the file, wherever that is. */
import { createPortal } from 'react-dom';
import type { File } from '#calls/shapes/files.ts';
import { Button, ButtonLink } from '#page/pieces/button.tsx';
import type { Full } from '#page/pieces/file-type.ts';
import type { Kept } from './kept.ts';
import { useRefocus } from '#page/pieces/refocus.ts';
import type { Talk } from './talk.ts';

interface Props {
  file: File;
  kept: Pick<Kept, 'side' | 'turnTo'>;
  talk: Talk | undefined;
  /** What gets the whole screen, and whether it has it now. */
  box: Element | null;
  hasScreen: boolean;
  /** Where they stand. */
  at: Element | null;
  /** Those of its type. */
  own?: Full['buttons'];
  canFill?: boolean;
}

export function Buttons({ file, kept, talk, box, hasScreen, at, own, canFill = false }: Props) {
  const around = useRefocus<HTMLSpanElement>(hasScreen, at !== null);
  const turn = () => void (hasScreen ? document.exitFullscreen() : box?.requestFullscreen());
  const all = (
    <>
      {talk && <CommentsButton talk={talk} kept={kept} />}
      {own?.map(({ icon, label, press, off = false }) => (
        <Button key={icon} look="plain" icon={icon} label={label} onClick={press} off={off} />
      ))}
      {file.url !== undefined && <ButtonLink icon="open" label="Open file" href={file.url} />}
      {canFill && document.fullscreenEnabled && (
        <span ref={around} className="flex">
          <Button look="plain" icon="full" label={hasScreen ? 'Exit full screen' : 'Full screen'} onClick={turn} />
        </span>
      )}
    </>
  );
  return at && createPortal(all, at);
}

/** It says how many are open. */
function CommentsButton({ talk: { comments }, kept: { side, turnTo } }: { talk: Talk; kept: Props['kept'] }) {
  const isOn = side === 'comments';
  const around = useRefocus<HTMLSpanElement>(isOn);
  const count = comments.filter(({ resolved }) => !resolved).length;
  const says = count === 0 ? 'Comments' : `Comments, ${count} open`;
  return (
    <span ref={around} className="flex">
      <Button
        look="plain"
        icon="comment"
        label={isOn ? 'Close comments' : says}
        on={isOn}
        onClick={() => turnTo(isOn ? undefined : 'comments')}
      >
        {count === 0 ? undefined : count}
      </Button>
    </span>
  );
}
