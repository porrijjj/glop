/** One file with everything around it, the same for every type of file, or two that are compared. */
import { useState, useSyncExternalStore, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { useAim } from './aim.ts';
import { besideOf, type Beside } from './beside.tsx';
import { FirstTools } from './compare.tsx';
import { FileTitle } from './file-title.tsx';
import { useLearned } from './learned.ts';
import { ShownFile } from './shown-file.tsx';
import { SideBar } from './side-bar.tsx';
import { filesOf, type Alike } from './sides.ts';

type ForFile = Pick<ComponentProps<typeof ShownFile>, 'iconOf' | 'kept' | 'load' | 'linkTo' | 'shelf'>;

interface Props extends ForFile, Pick<Beside, 'draw'> {
  file: File;
  /** Its comments. Left out where nobody can comment on it. */
  talk?: Beside['talk'];
  /** What it can be compared with. */
  alike: Alike | undefined;
  /** Where its buttons go, in whatever is above it. */
  above: Element | null;
  /** What stands before its own buttons. */
  tools?: ReactNode;
  /** Its name lies over its corner, where nothing above it says it. */
  corner?: boolean;
}

/** Another file in its place is opened anew. Another save of the same one is not. */
export const Viewer = (props: Props) => <Opened key={`${props.file.type} ${props.file.path}`} {...props} />;

function Opened(props: Props) {
  const { file, iconOf, alike, kept, load, talk: said, above, tools, corner = false, draw, linkTo, shelf } = props;
  const files = filesOf(file, alike, kept.against);
  // Two that are compared have no comments, and neither does a link, since what is behind it can change at any time
  const talk = files.length === 1 && file.link === undefined ? said : undefined;
  const [box, setBox] = useState<HTMLElement | null>(null);
  const [own, setOwn] = useState<HTMLElement | null>(null);
  const [optionsAt, setOptionsAt] = useState<HTMLElement | null>(null);
  const { hears, ...learned } = useLearned();
  const hasScreen = useHasScreen(box);
  const aim = useAim(talk, kept);
  const at = hasScreen ? own : above;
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
          <FileTitle files={files} kept={kept} />
          <span ref={setOwn} className="ml-auto flex flex-wrap items-center gap-1" />
        </header>
      )}
      <FirstTools tools={tools} alike={alike} kept={kept} at={at} />
      <SideBar
        open={besideOf({ files, ...learned, setOptionsAt, draw, linkTo, side: kept.side, talk, aim })}
        kept={kept}
      >
        <ShownFile
          {...{ files, iconOf, corner, kept, load, linkTo, shelf, hears, talk, aim }}
          buttons={{ box, hasScreen, at, optionsAt }}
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

const listen = (changed: () => void) => {
  document.addEventListener('fullscreenchange', changed);
  return () => document.removeEventListener('fullscreenchange', changed);
};
const useHasScreen = (box: Element | null) =>
  useSyncExternalStore(listen, () => box !== null && document.fullscreenElement === box);
