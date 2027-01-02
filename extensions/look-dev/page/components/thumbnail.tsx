import type { Part } from '#extensions/look-dev/page/part.tsx';
import { fileOf } from '#extensions/look-dev/page/sample/file-of.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { InPlace } from '#extensions/look-dev/page/sample/viewing.tsx';

const LAMP = {
  path: 'https://lamps.example/harbor',
  type: null,
  name: 'Lamps of the old harbor',
  link: 'https://lamps.example/harbor',
  site: 'lamps.example',
};

const DOCK = { path: 'maps/dock.blend', type: null, name: 'dock.blend', program: 'Blender' };

export default {
  name: 'Thumbnail',
  about: 'Shows a small preview of a file or web link.',
  examples: [
    { name: 'On a card', shows: <InPlace file={FILES.lantern} place="card" /> },
    { name: 'On a file shelf', shows: <InPlace file={FILES.lantern} place="tile" /> },
    { name: 'In a row', shows: <InPlace file={FILES.lantern} place="row" /> },
    { name: 'With a badge', shows: <InPlace file={FILES.turn} place="tile" /> },
    { name: 'Without a picture', shows: <InPlace file={FILES.planks} place="row" /> },
    { name: 'Web link', shows: <InPlace file={fileOf({ ...LAMP, preview: FILES.lantern.preview })} place="card" /> },
    { name: 'Web link without a picture', shows: <InPlace file={fileOf(LAMP)} place="card" /> },
    { name: 'File with a program', shows: <InPlace file={fileOf(DOCK)} place="card" /> },
  ],
  rules: [
    'On a card, the whole picture shows; on a file shelf and in a row, it fills its frame.',
    'Without a picture, it shows the file type’s icon.',
    'A corner badge shows what the picture cannot, such as a video’s duration. Rows omit badges.',
  ],
} satisfies Part;
