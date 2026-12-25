/** Puts what a type draws into its place: one file alone, or two that are seen as one. */
import type { Pane } from '#page/pieces/file-type.ts';
import { FilePane } from './file-place.tsx';
import type { Kept } from './kept.ts';
import type { Hears } from './learned.ts';
import type { Files } from './sides.ts';
import { Twin } from './twin.tsx';

interface Props {
  panes: readonly Pane[];
  files: Files;
  /** Hears what the type found out about each file. */
  learn: Hears['measured'];
  kept: Kept;
}

export function Frames({ panes: [pane, other], files: [file, second], learn, kept }: Props) {
  const shows = pane && <FilePane pane={pane} file={file} learn={learn[0]} />;
  if (!second || !other) return shows;
  return (
    <Twin
      sides={[
        { name: file.name, shows },
        { name: second.name, shows: <FilePane pane={other} file={second} learn={learn[1]} /> },
      ]}
      kept={kept}
      asOne
      rest={pane?.rest}
    />
  );
}
