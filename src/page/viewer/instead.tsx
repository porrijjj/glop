/** What stands in the place of a file that can't be shown here: the way to its website, or why it isn't there. Its name is above it or in its corner. */
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { useElsewhere } from '#page/pieces/elsewhere.ts';
import { PlayButton } from '#page/pieces/play-button.tsx';
import { Program } from '#page/pieces/program.tsx';
import { useProgramStart } from '#page/pieces/program-start.ts';
import { Website } from '#page/pieces/website.tsx';
import { sayAbsent } from '#page/pieces/words.ts';

interface Props {
  file: File;
  /** Why its type doesn't show this one. */
  refused?: string | undefined;
}

export function Instead({ file, refused }: Props) {
  const how = file.state === 'not downloaded' ? { name: 'Run git lfs pull to download it' } : {};
  const isElsewhere = useElsewhere()(file);
  const start = useProgramStart()(file);
  if (!file.state && file.type === null && (file.starts === true || file.program !== undefined))
    return (
      <div className="absolute inset-0 bg-deep text-soft">
        <Program name={file.program} />
        {start && <PlayButton does="start" press={start} place="corner" />}
      </div>
    );
  if (!isElsewhere) return <Absent says={refused ?? sayAbsent(file.state)} {...how} />;
  return (
    <div className="absolute inset-0 bg-deep text-blue">
      <Website file={file} />
      <a
        href={file.link}
        target="_blank"
        rel="noreferrer"
        title="Open link"
        aria-label={`Open link: ${file.name}`}
        className="absolute inset-0"
      />
    </div>
  );
}
