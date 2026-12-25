/** Puts what a type draws into its place: one file alone, or two that are seen as one. */
import type { File } from '#calls/shapes/files.ts';
import type { Again } from '#page/pieces/again.ts';
import type { Pane } from '#page/pieces/file-type.ts';
import type { IconName } from '#page/pieces/icons.ts';
import { FilePane } from './file-place.tsx';
import type { Kept } from './kept.ts';
import type { Hears } from './learned.ts';
import type { Files } from './sides.ts';
import { Twin } from './twin.tsx';
import type { Look } from './types.ts';

interface Props {
  panes: readonly Pane[];
  files: Files;
  /** That of the type of a file. */
  iconOf: (file: File) => IconName;
  look: Pick<Look, 'behind' | 'by'>;
  /** Whether each could be loaded. */
  tries: readonly [Again, Again];
  /** Hears what the type found out about each file. */
  learn: Hears['measured'];
  kept: Kept;
}

export function Frames({ panes: [pane, other], files: [file, second], iconOf, look, tries, learn, kept }: Props) {
  const shows = pane && (
    <FilePane pane={pane} file={file} icon={iconOf(file)} look={look} tried={tries[0]} learn={learn[0]} />
  );
  if (!second || !other) return shows;
  return (
    <Twin
      sides={[
        { name: file.name, shows },
        {
          name: second.name,
          shows: (
            <FilePane pane={other} file={second} icon={iconOf(second)} look={look} tried={tries[1]} learn={learn[1]} />
          ),
        },
      ]}
      kept={kept}
      asOne
      rest={pane?.rest}
    />
  );
}
