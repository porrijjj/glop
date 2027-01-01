import { type File, Files, FileTile, Grouped, useProject } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';
import { fileOf } from '#extensions/look-dev/page/sample/file-of.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';

const { boat, lantern, footstep, outline, gull } = FILES;

const PLAIN = [
  fileOf({ path: 'sketch/lantern-layers.psd', type: null, url: 'layers', bytes: 2_516_582 }),
  fileOf({ path: 'build/exports.zip', type: null, url: 'exports', bytes: 317_440 }),
  fileOf({ path: 'sketch/lantern-back.png', type: 'image', state: 'missing' }),
];

const STAGE: readonly (readonly [File, string])[] = [
  [outline, 'Needs changes'],
  [boat, 'In review'],
  [lantern, 'Done'],
  [gull, 'Done'],
];

function ByProgress() {
  const { workflowProgress } = useProject().setup;
  return (
    <Grouped
      place="look-dev/shelf"
      all={STAGE.flatMap(([file, far]) => {
        const progress = workflowProgress.find((one) => one.name === far)?.id;
        const tile = <FileTile key={file.path} file={file} />;
        return progress === undefined ? [] : [{ id: file.path, workflowProgress: progress, tile }];
      })}
    />
  );
}

export default {
  name: 'File shelf',
  about: 'Shows several files that belong together.',
  examples: [
    {
      name: 'With and without pictures',
      size: 'wide',
      shows: <Files files={[{ ...lantern, comments: 2 }, boat, footstep, ...PLAIN]} />,
    },
    { name: 'By workflow progress', size: 'wide', shows: <ByProgress /> },
  ],
  rules: [
    'Files with a picture come first, followed by the rest as a short list.',
    'In a stage, files are grouped by workflow progress so what needs attention comes first.',
    'Clicking a file opens it in a popup.',
  ],
} satisfies Part;
