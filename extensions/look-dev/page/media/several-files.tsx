import { type File, Files, FileTile, Grouped, useProject } from '#page/for-pieces.ts';
import { fileOf } from '#extensions/look-dev/page/sample/file-of.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Open } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const { boat, boatNow, lantern, crate, outline, market, gullSketch } = FILES;

const PLAIN = [
  fileOf({ path: 'sketch/lantern-layers.psd', type: null, url: 'layers', bytes: 2_516_582 }),
  fileOf({ path: 'build/exports.zip', type: null, url: 'exports', bytes: 317_440 }),
];

function ByProgress() {
  const { workflow } = useProject().setup;
  const at = (name: string) => workflow.find((one) => one.name === name)?.id;
  const all: [File, string][] = [
    [outline, 'Needs changes'],
    [market, 'In review'],
    [lantern, 'Done'],
    [gullSketch, 'Done'],
  ];
  return (
    <Grouped
      place="look-dev/shelf"
      all={all.map(([file, far]) => ({
        id: file.path,
        workflow: at(far),
        tile: <FileTile key={file.path} file={file} />,
      }))}
    />
  );
}

export default function SeveralFiles() {
  return (
    <Topic name="Several files" about="Files that belong together stand on a shelf. A click opens one in the viewer.">
      <Example name="Shelf" about="First a picture of each, then the names of those without one." wide>
        <Files files={[{ ...lantern, comments: 2 }, boat, crate, ...PLAIN]} />
      </Example>
      <Example name="By workflow progress" about="In a stage with several files, so what needs work comes first." wide>
        <ByProgress />
      </Example>
      <Example
        name="Two compared"
        about="Any two can stand side by side. Images and 3D models can also be split by a line, or laid over each other."
        wide
      >
        <Open file={boat} other={{ own: 'Sketch', name: 'Build', file: boatNow, way: 'split' }} />
      </Example>
    </Topic>
  );
}
