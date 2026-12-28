/** The name of an open file, which opens what is known about it. */
import type { File } from '#calls/shapes/files.ts';
import { Button } from '#page/pieces/button.tsx';
import { Icon } from '#page/pieces/icon.tsx';
import { sayBytes } from '#page/pieces/words.ts';
import type { Kept } from './kept.ts';
import { useRefocus } from '#page/pieces/refocus.ts';

interface Props {
  file: Pick<File, 'name' | 'bytes'>;
  kept: Pick<Kept, 'side' | 'turnTo'>;
  /** Which one it is of several, such as "2 of 4". */
  count?: string | undefined;
}

/** Above the file, with how large it is. */
export function FileName({ file: { name, bytes }, kept: { side, turnTo }, count }: Props) {
  const facts = [bytes === undefined ? undefined : sayBytes(bytes), count].filter((fact) => fact !== undefined);
  const open = side === 'info';
  const around = useRefocus<HTMLSpanElement>(open);
  return (
    <span className="flex items-baseline gap-1 text-2">
      <span ref={around} className="words-first flex">
        <Button
          look="plain"
          label={open ? 'Close file info' : 'File info'}
          on={open}
          onClick={() => turnTo(open ? undefined : 'info')}
        >
          <span aria-hidden className="cut-short">
            {name}
          </span>
          <span className="sr-only">{name}, file info</span>
          <Icon name="info" />
        </Button>
      </span>
      {facts.length > 0 && <span className="flex-none font-1 text-soft">{facts.join(' · ')}</span>}
    </span>
  );
}
