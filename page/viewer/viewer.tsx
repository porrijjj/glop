/** One file with everything around it, the same for every type of file. */
import { useState, useSyncExternalStore } from 'react';
import type { File } from '#calls/shapes/files.ts';
import type { Load, Pane } from '#page/pieces/file-type.ts';
import { FileInfo, type FileInfoProps } from './file-info.tsx';
import { FileName } from './file-name.tsx';
import type { Kept } from './kept.ts';
import { ShownFile } from './shown-file.tsx';
import { SideBar } from './side-bar.tsx';

interface Props extends Pick<FileInfoProps, 'draw' | 'linkTo'> {
  file: File;
  kept: Kept;
  load: Load;
  /** Where its buttons go, in whatever is above it. */
  above: Element | null;
}

/** Another file in its place is opened anew. Another save of the same one is not. */
export const Viewer = (props: Props) => <Opened key={`${props.file.type} ${props.file.path}`} {...props} />;

function Opened({ file, kept, load, above, draw, linkTo }: Props) {
  const [box, setBox] = useState<HTMLElement | null>(null);
  const [own, setOwn] = useState<HTMLElement | null>(null);
  const [measured, learn] = useState<Pane['measured']>();
  const hasScreen = useHasScreen(box);
  const info = <FileInfo file={file} measured={measured} draw={draw} linkTo={linkTo} />;
  return (
    <section ref={setBox} aria-label={file.name} className="file-room flex min-h-0 flex-1 flex-col bg-sunk">
      {hasScreen && (
        <header className="flex screen-title flex-none flex-wrap items-center gap-1 border-b border-line bg-raised py-1 pr-2 pl-3">
          <FileName file={file} kept={kept} />
          <span ref={setOwn} className="ml-auto flex flex-wrap items-center gap-1" />
        </header>
      )}
      <SideBar open={kept.side === 'info' ? { name: 'File info', shows: info } : undefined} kept={kept}>
        <ShownFile
          file={file}
          kept={kept}
          load={load}
          learn={learn}
          buttons={{ box, hasScreen, at: hasScreen ? own : above }}
        />
      </SideBar>
    </section>
  );
}

const listen = (changed: () => void) => {
  document.addEventListener('fullscreenchange', changed);
  return () => document.removeEventListener('fullscreenchange', changed);
};
const useHasScreen = (box: Element | null) =>
  useSyncExternalStore(listen, () => box !== null && document.fullscreenElement === box);
