/** What can be done with a file. It stands in whatever is above the file, wherever that is. */
import { createPortal } from 'react-dom';
import type { File } from '#calls/shapes/files.ts';
import { Button, ButtonLink } from '#page/pieces/button.tsx';
import type { Full } from '#page/pieces/file-type.ts';
import { Ways } from './compare.tsx';
import type { Kept } from './kept.ts';
import { useRefocus } from '#page/pieces/refocus.ts';
import { useProgramStart } from '#page/pieces/program-start.ts';
import { CommentsButton, SideButton } from './side-buttons.tsx';
import type { Talk } from './talk.ts';

interface Props {
  file: File;
  kept: Pick<Kept, 'side' | 'turnTo' | 'comparison' | 'keepComparison'>;
  talk: Talk | undefined;
  /** Whether the file has the whole screen, and what gives it that or takes it back. */
  hasScreen: boolean;
  turn: () => void;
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

export function Buttons({ file, kept, talk, hasScreen, turn, at, own, options, optionsAt, canFill, asOne }: Props) {
  const around = useRefocus<HTMLSpanElement>(hasScreen, at !== null);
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
      {asOne !== true && <StartButton file={file} />}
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

/** For a file that is shown here. In the place of any other stands a button that is easier to find. */
function StartButton({ file }: { file: File }) {
  const start = useProgramStart()(file);
  if (!start || file.type === null) return null;
  return <Button look="plain" icon="rocket" label={`Start ${file.program ?? file.name}`} onClick={start} />;
}

/** The way to the file itself. In the app nothing happens when it is gone, until the page says so in its place. */
function OutButton({ file: { link, url } }: { file: File }) {
  if (link !== undefined) return <ButtonLink icon="open" label="Open link" href={link} />;
  if (url === undefined) return null;
  const { glopper: app } = window;
  if (!app) return <ButtonLink icon="download" label="Download" href={url} download />;
  return <Button look="plain" icon="folder" label="Show in folder" onClick={() => void app.showInFolder(url)} />;
}
