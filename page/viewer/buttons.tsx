/** What can be done with a file. It stands in whatever is above the file, wherever that is. */
import { createPortal } from 'react-dom';
import type { File } from '#calls/shapes/files.ts';
import { Button, ButtonLink } from '#page/pieces/button.tsx';
import type { Full } from '#page/pieces/file-type.ts';
import { useRefocus } from './refocus.ts';

interface Props {
  file: File;
  /** What gets the whole screen, and whether it has it now. */
  box: Element | null;
  hasScreen: boolean;
  /** Where they stand. */
  at: Element | null;
  /** Those of its type. */
  own?: Full['buttons'];
  canFill?: boolean;
}

export function Buttons({ file, box, hasScreen, at, own, canFill = false }: Props) {
  const around = useRefocus<HTMLSpanElement>(hasScreen, at !== null);
  const turn = () => void (hasScreen ? document.exitFullscreen() : box?.requestFullscreen());
  const all = (
    <>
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
