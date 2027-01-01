/** The files of something to read, such as a tool, each as a part of its text. */
import type { File } from '#calls/shapes/files.ts';
import { load } from '#page/data/load.ts';
import { under } from '#page/pieces/under.ts';
import { IfDrawn } from '#page/viewer/if-drawn.tsx';
import { inText } from '#page/viewer/in-text.tsx';
import { Part } from '#page/viewer/part.tsx';
import { useFileLinks } from './file-links.ts';
import type { Shown } from './facts.tsx';
import { Files } from './files.tsx';
import { linkedIn, linkedTo } from './linked.tsx';

/** Those that another of them shows already don't come again. */
export function InText({ shown: about, files }: { shown: Shown; files: readonly File[] }) {
  const linkTo = useFileLinks();
  // A link to the file of a guide opens the guide, at the heading that it names
  const record = ({ guides }: File, to: string) => {
    const guide = under(guides, to);
    const [, heading] = to.split('#');
    return guide === undefined ? linkedIn(about)(to) : linkedTo(about, guide, { heading });
  };
  const names = inText({ load, linkTo, record, shelf: (some) => <Files files={some} /> });
  const shown = new Set(files.flatMap(({ shows = {} }) => Object.values(shows).map(({ path }) => path)));
  return files
    .filter(({ path }) => !shown.has(path))
    .map((file) => {
      const plain = <Files files={[file]} />;
      return (
        <div key={file.path} className="mt-4">
          {file.type === null || file.state ? (
            plain
          ) : (
            <IfDrawn type={file.type} instead={plain}>
              <Part
                file={file}
                type={file.type}
                load={load}
                href={linkTo(file.path)}
                document={names}
                otherwise={plain}
              />
            </IfDrawn>
          )}
        </div>
      );
    });
}
