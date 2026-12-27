/** What can be done with a file. It stands in whatever is above the file, wherever that is. */
import { createPortal } from 'react-dom';
import type { File } from '#calls/shapes/files.ts';
import { Button, ButtonLink } from '#page/pieces/button.tsx';
import type { Full } from '#page/pieces/file-type.ts';
import type { IconName } from '#page/pieces/icons.ts';
import { Ways } from './compare.tsx';
import type { Kept } from './kept.ts';
import { lower } from '#calls/shapes/lower.ts';
import { useRefocus } from '#page/pieces/refocus.ts';
import { isOpen, type Talk } from './talk.ts';

interface Props {
  file: File;
  kept: Pick<Kept, 'side' | 'turnTo' | 'comparison' | 'keepComparison'>;
  talk: Talk | undefined;
  /** What gets the whole screen, and whether it has it now. */
  box: Element | null;
  hasScreen: boolean;
  /** Where they stand. */
  at: Element | null;
  /** Those of its type. */
  own?: Full['buttons'];
  /** Its Display options, and the place for them while they are open. */
  options?: Full['options'];
  optionsAt: Element | null;
  canFill?: boolean;
  /** Two are seen as one, so there is more than one way to compare them. */
  asOne?: boolean;
}

export function Buttons({ file, kept, talk, box, hasScreen, at, own, options, optionsAt, canFill, asOne }: Props) {
  const around = useRefocus<HTMLSpanElement>(hasScreen, at !== null);
  const turn = () => void (hasScreen ? document.exitFullscreen() : box?.requestFullscreen());
  const all = (
    <>
      {asOne === true && (
        <span className="mr-2 flex">
          <Ways kept={kept} />
        </span>
      )}
      {talk && <CommentsButton talk={talk} kept={kept} />}
      {options !== undefined && <SideButton opens="options" name={OPTIONS} says={OPTIONS} icon="sliders" kept={kept} />}
      {own?.map(({ icon, label, press, off = false }) => (
        <Button key={icon} look="plain" icon={icon} label={label} onClick={press} off={off} />
      ))}
      {asOne !== true && <OutButton file={file} />}
      {canFill === true && document.fullscreenEnabled && (
        <span ref={around} className="flex">
          <Button look="plain" icon="full" label={hasScreen ? 'Exit full screen' : 'Full screen'} onClick={turn} />
        </span>
      )}
    </>
  );
  return (
    <>
      {at && createPortal(all, at)}
      {optionsAt && createPortal(options, optionsAt)}
    </>
  );
}

const OPTIONS = 'Display options';

/** The way to the file itself. In the app nothing happens when it is gone, until the page says so in its place. */
function OutButton({ file: { link, url } }: { file: File }) {
  if (link !== undefined) return <ButtonLink icon="open" label="Open link" href={link} />;
  if (url === undefined) return null;
  const { glopper: app } = window;
  if (!app) return <ButtonLink icon="download" label="Download" href={url} download />;
  return <Button look="plain" icon="folder" label="Show in folder" onClick={() => void app.showInFolder(url)} />;
}

/** It says how many are open. */
function CommentsButton({ talk: { comments }, kept }: { talk: Talk; kept: Props['kept'] }) {
  const count = comments.filter(isOpen).length;
  return (
    <SideButton
      opens="comments"
      name="Comments"
      says={count === 0 ? 'Comments' : `Comments, ${count} open`}
      icon="comment"
      kept={kept}
      {...(count > 0 && { count })}
    />
  );
}

interface SideButtonProps {
  opens: string;
  /** What it opens is called. */
  name: string;
  /** What it says while that is closed. */
  says: string;
  icon: IconName;
  kept: Pick<Kept, 'side' | 'turnTo'>;
  /** How many there are, which `says` says too. */
  count?: number;
}

/** Opens a side bar, and closes it again. */
function SideButton({ opens, name, says, icon, kept: { side, turnTo }, count }: SideButtonProps) {
  const isOn = side === opens;
  const label = isOn ? `Close ${lower(name)}` : says;
  const around = useRefocus<HTMLSpanElement>(isOn);
  return (
    <span ref={around} className="flex">
      <Button look="plain" icon={icon} label={label} on={isOn} onClick={() => turnTo(isOn ? undefined : opens)}>
        {count !== undefined && (
          <>
            <span aria-hidden>{count}</span>
            <span className="sr-only">{label}</span>
          </>
        )}
      </Button>
    </span>
  );
}
