/** The name of a file over its own corner, which opens what is known about it. */
import { Icon } from '#page/pieces/icon.tsx';
import { useRefocus } from '#page/pieces/refocus.ts';
import type { Kept } from './kept.ts';

interface Props {
  name: string;
  /** The side bar it opens. */
  opens: 'info' | 'info:2';
  kept: Pick<Kept, 'side' | 'turnTo'>;
  /** There is no other file here, so nobody has to be told which one it is about. */
  alone?: boolean;
}

export function Corner({ name, opens, kept: { side, turnTo }, alone = false }: Props) {
  const isOpen = side === opens;
  const around = useRefocus<HTMLSpanElement>(isOpen);
  const does = isOpen ? 'Close file info' : 'File info';
  return (
    <span ref={around} className="flex max-w-full text-1">
      <button
        type="button"
        title={alone ? does : `${does} for ${name}`}
        aria-pressed={isOpen}
        onClick={() => turnTo(isOpen ? undefined : opens)}
        className={`flex min-h-control-1 min-w-0 cursor-pointer items-center gap-2 rounded-2 px-2 py-1 font-2 ring-name ${isOpen ? 'bg-blue-wash text-blue' : 'bg-label-name hover:bg-raised'}`}
      >
        <span aria-hidden className="cut-short">
          {name}
        </span>
        <span className="sr-only">{name}, file info</span>
        <Icon name="info" />
      </button>
    </span>
  );
}
