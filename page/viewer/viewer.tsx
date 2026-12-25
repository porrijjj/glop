/** One file with everything around it, the same for every type of file. */
import { useCallback, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import type { File } from '#calls/shapes/files.ts';
import type { Load, Pane } from '#page/pieces/file-type.ts';
import { useAim } from './aim.ts';
import { besideOf, type Beside } from './beside.tsx';
import { FileName } from './file-name.tsx';
import type { Kept } from './kept.ts';
import { ShownFile } from './shown-file.tsx';
import { SideBar } from './side-bar.tsx';
import type { Talk } from './talk.ts';

interface Props extends Pick<Beside, 'draw' | 'linkTo'> {
  file: File;
  kept: Kept;
  load: Load;
  /** Its comments. Left out where nobody can comment on it. */
  talk?: Talk | undefined;
  /** Where its buttons go, in whatever is above it. */
  above: Element | null;
}

/** Another file in its place is opened anew. Another save of the same one is not. */
export const Viewer = (props: Props) => <Opened key={`${props.file.type} ${props.file.path}`} {...props} />;

function Opened({ file, kept, load, talk, above, draw, linkTo }: Props) {
  const [box, setBox] = useState<HTMLElement | null>(null);
  const [own, setOwn] = useState<HTMLElement | null>(null);
  const [measured, learn] = useState<Pane['measured']>();
  const [clips, learnClips] = useClips();
  const hasScreen = useHasScreen(box);
  const aim = useAim(talk, kept);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape lets go of what is chosen in it
    <section
      ref={setBox}
      aria-label={file.name}
      tabIndex={-1} // so a click on the file leaves the keyboard in here
      onKeyDown={(event) => escape(event, aim.letGo)}
      className="file-room flex min-h-0 flex-1 flex-col bg-sunk outline-none"
    >
      {hasScreen && (
        <header className="flex screen-title flex-none flex-wrap items-center gap-1 border-b border-line bg-raised py-1 pr-2 pl-3">
          <FileName file={file} kept={kept} />
          <span ref={setOwn} className="ml-auto flex flex-wrap items-center gap-1" />
        </header>
      )}
      <SideBar open={besideOf({ file, measured, draw, linkTo, side: kept.side, clips, talk, aim })} kept={kept}>
        <ShownFile
          file={file}
          kept={kept}
          load={load}
          learn={learn}
          learnClips={learnClips}
          talk={talk}
          aim={aim}
          buttons={{ box, hasScreen, at: hasScreen ? own : above }}
        />
      </SideBar>
    </section>
  );
}

/** An open menu takes it first. Without anything to let go of, it is for whatever the file is in. */
function escape(event: KeyboardEvent, letGo: (() => void) | undefined) {
  if (!letGo || event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
  if (document.querySelector(':popover-open')) return;
  event.preventDefault();
  letGo();
}

/** What only its type found out: the names of the movements in it. The same ones again are no change. */
function useClips() {
  const [clips, set] = useState<readonly string[]>([]);
  const learn = useCallback(
    (names: readonly string[] = []) => set((was) => (String(was) === String(names) ? was : names)),
    [],
  );
  return [clips, learn] as const;
}

const listen = (changed: () => void) => {
  document.addEventListener('fullscreenchange', changed);
  return () => document.removeEventListener('fullscreenchange', changed);
};
const useHasScreen = (box: Element | null) =>
  useSyncExternalStore(listen, () => box !== null && document.fullscreenElement === box);
