import { type File, Files, FileTile, Grouped, Tiles, useProject } from '#page/for-pieces.ts';
import { fileOf } from '#extensions/look-dev/page/sample/file-of.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { OnShelf, Open } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const { boat, boatBuilt, lantern, footstep, outline, gull, flap, turn, model, handle } = FILES;

const PLAIN = [
  fileOf({ path: 'sketch/lantern-layers.psd', type: null, url: 'layers', bytes: 2_516_582 }),
  fileOf({ path: 'build/exports.zip', type: null, url: 'exports', bytes: 317_440 }),
];

const site = fileOf({
  path: 'https://lamps.example/harbor',
  type: null,
  link: 'https://lamps.example/harbor',
  site: 'lamps.example',
  preview: lantern.preview,
});
const BADGES: readonly (readonly [name: string, file: File])[] = [
  ['Animated image', flap],
  ['Video', turn],
  ['3D model', model],
  ['Animated 3D model', handle],
  ['Sound, with its length', footstep],
  ['Web link, which opens on its own site', site],
];

function ByProgress() {
  const { workflow } = useProject().setup;
  const at = (name: string) => workflow.find((one) => one.name === name)?.id;
  const all: [File, string][] = [
    [outline, 'Needs changes'],
    [boat, 'In review'],
    [lantern, 'Done'],
    [gull, 'Done'],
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
    <Topic
      name="File shelves and comparison"
      about="Related files appear together on a shelf and open in the full viewer when clicked."
    >
      <Example
        name="Shelf"
        about="Shows visual thumbnails first, followed by a compact list of files without thumbnails."
        wide
      >
        <Files files={[{ ...lantern, comments: 2 }, boat, footstep, ...PLAIN]} />
      </Example>
      <Example
        name="Media badges"
        about="A small label in the corner says what the picture alone can’t. Rows are too small for one."
        wide
      >
        <Tiles>
          {BADGES.map(([name, file]) => (
            <OnShelf key={name} name={name} file={file} />
          ))}
        </Tiles>
      </Example>
      <Example
        name="Grouped by workflow progress"
        about="Groups multi-file stages by workflow progress so files needing attention appear first."
        wide
      >
        <ByProgress />
      </Example>
      <Example
        name="Comparison"
        about="Compares any two files side by side. Images and 3D models also support split-divider and overlay modes."
        wide
      >
        <Open file={boat} other={{ own: 'Sketch', name: 'Build', file: boatBuilt, way: 'split' }} />
      </Example>
    </Topic>
  );
}
