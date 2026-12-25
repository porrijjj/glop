/** One file with everything around it, the same for every type of file, or two that are compared. */
import { useState, useSyncExternalStore, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react';
import { useAim } from './aim.ts';
import { besideOf, type Beside } from './beside.tsx';
import { FirstTools } from './compare.tsx';
import { FileTitle } from './file-title.tsx';
import { useLearned } from './learned.ts';
import { ShownFile } from './shown-file.tsx';
import { SideBar } from './side-bar.tsx';
import { sayFiles, type Alike, type Files } from './sides.ts';

type ForFile = Pick<ComponentProps<typeof ShownFile>, 'iconOf' | 'kept' | 'load' | 'linkTo' | 'shelf' | 'gone'>;

interface Props extends ForFile, Pick<Beside, 'draw'> {
  files: Files;
  /** Its comments. Left out where nobody can comment on it. */
  talk?: Beside['talk'];
  /** What somebody can choose to compare it with. */
  alike?: Alike | undefined;
  /** Where its buttons go, in whatever is above it. */
  above?: Element | null;
  /** What stands before its own buttons. */
  tools?: ReactNode;
  /** Its name lies over its corner, where nothing above it says it. */
  corner?: boolean;
  /** It stands between other things, with a header of its own, as high as what it shows. The wheel scrolls past it. */
  framed?: boolean;
  /** Whether it is on or near the screen. */
  near?: boolean;
}

/** Another file in its place is opened anew. Another save of the same one is not. */
export const Viewer = (props: Props) => <Opened key={`${props.files[0].type} ${props.files[0].path}`} {...props} />;

function Opened(props: Props) {
  const { files, alike, iconOf, kept, load, talk: said, above = null, tools, corner = false, framed = false } = props;
  const { draw, linkTo, shelf, gone, near = true } = props;
  const [file] = files;
  // Two that are compared have no comments, and neither does a link, since what is behind it can change at any time
  const talk = files.length === 1 && file.link === undefined ? said : undefined;
  const [box, setBox] = useState<HTMLElement | null>(null);
  const [own, setOwn] = useState<HTMLElement | null>(null);
  const [optionsAt, setOptionsAt] = useState<HTMLElement | null>(null);
  const { hears, ...learned } = useLearned();
  const hasScreen = useHasScreen(box);
  const aim = useAim(talk, kept);
  const hasHeader = framed || hasScreen;
  const at = hasHeader ? own : above;
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape lets go of what is chosen in it
    <section
      ref={setBox}
      aria-label={sayFiles(files)}
      tabIndex={-1} // so a click on the file leaves the keyboard in here
      onKeyDown={(event) => escape(event, aim.letGo)}
      className={`file-room flex min-h-0 flex-1 flex-col bg-sunk outline-none ${framed && !hasScreen ? 'file-framed' : ''}`}
    >
      {hasHeader && (
        <header className="flex screen-title flex-none flex-wrap items-center gap-1 border-b border-line bg-raised py-1 pr-2 pl-3">
          <FileTitle files={files} kept={kept} />
          <span ref={setOwn} className="ml-auto flex flex-wrap items-center justify-end gap-1" />
        </header>
      )}
      <FirstTools tools={tools} alike={alike} kept={kept} at={at} />
      <SideBar
        open={besideOf({ files, ...learned, setOptionsAt, draw, linkTo, side: kept.side, talk, aim })}
        kept={kept}
      >
        <ShownFile
          {...{ files, iconOf, corner, kept, load, linkTo, shelf, gone, near, hears, talk, aim }}
          wheel={!framed || hasScreen}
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
