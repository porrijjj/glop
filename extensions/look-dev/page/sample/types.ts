/** A file of each type that Glopper brings, and what that type does with it. */
import type { File } from '#page/for-pieces.ts';
import { FILES } from './files.ts';
import type { OpenProps, SmallSays } from './viewing.tsx';

export interface Moving {
  name: string;
  about: string;
  file: File;
  /** What it does on a card, on a tile and in a row. */
  says: SmallSays;
}

/** What a type has to show of itself, and the words beside each. */
export interface Sample extends Pick<OpenProps, 'comments'> {
  file: File;
  small: string;
  says?: SmallSays;
  /** Only for one that looks another way in a text than in full. */
  within?: string;
  full: string;
  moving?: Moving;
  /** What only this type has. */
  more?: readonly (OpenProps & { name: string; about: string })[];
}

const ICON =
  'A card and a tile show how the file starts. A row is too small for that and shows the icon of the file type.';

export const SAMPLES: Readonly<Record<string, Sample>> = {
  image: {
    file: FILES.boat,
    small: 'A card shows the whole image. A tile and a row are filled, so its edges can be cut off.',
    within: 'The image alone, without a frame or toolbar. Click it to open the full viewer.',
    full: 'Scrolling goes past the image here. In full screen, scroll to zoom and drag to move it.',
    moving: {
      name: 'Animated image',
      about: 'On cards and tiles the badge says GIF. In full it always plays.',
      file: FILES.flap,
      says: { card: 'Plays on hover', tile: 'Plays on hover', row: 'Never plays' },
    },
  },
  model: {
    file: FILES.model,
    small:
      'A picture of the model. On hover the model itself takes its place on cards and tiles, where you can turn it.',
    says: { card: 'Drag to turn', tile: 'Drag to turn', row: 'Stays a picture' },
    within: 'Drag to turn the model. Scrolling goes past it.',
    full: 'Drag to turn the model. Scrolling goes past it here and zooms in full screen. Each numbered pin is a comment on that point of the surface.',
    comments: [
      { who: 'theo', text: 'The glass should bulge less here.', spot: { position: [0.1, 0.25, 0.134] } },
      { who: 'iris', text: 'More dents along this edge.', spot: { position: [0.18, 0.09, 0.05] } },
    ],
    moving: {
      name: 'Animated model',
      about: 'In full it has the media player. The menu in it picks one of the model’s animations.',
      file: FILES.handle,
      says: { card: 'Plays on hover', tile: 'Plays on hover', row: 'Never plays' },
    },
    more: [
      {
        name: 'Display options',
        about: 'Surface, light, and grid apply to all 3D models. Objects are shown or hidden in this file only.',
        file: FILES.model,
        side: 'options',
      },
      {
        name: 'Model comparison',
        about: 'Turning or zooming one model does the same to the other.',
        file: FILES.model,
        other: { own: 'Whole', name: 'Handle', file: FILES.handle, way: 'beside' },
      },
    ],
  },
  sound: {
    file: FILES.footstep,
    small: 'The waveform with its length. Sounds play right here, always from the start, and only when you click.',
    says: { card: 'Click to play or stop', tile: 'Click to play or stop', row: 'The whole picture is the button' },
    within: 'The same as on a card, in the width of the text.',
    full: 'The waveform with the media player below it. The numbered pin is a comment on that stretch, and it can also be on a single moment.',
    comments: [{ who: 'iris', text: 'The board creaks too long.', spot: { time: 0.1, until: 0.18 } }],
  },
  video: {
    file: FILES.turn,
    small: 'One frame of the video, with a play badge on cards and tiles.',
    says: { card: 'Plays on hover, without sound', tile: 'Plays on hover, without sound', row: 'Never plays' },
    within: 'Plays in place with the browser’s own controls.',
    full: 'The video with the media player below it. The numbered pin is a comment on that moment. Click its number to go there and see which part of the frame it is about.',
    comments: [
      {
        who: 'iris',
        text: 'The stripe is brighter than on the drawing.',
        spot: { time: 1, box: [0.46, 0.38, 0.17, 0.16] },
      },
    ],
  },
  markdown: { file: FILES.notes, small: ICON, full: 'A formatted document, with the image it names inside it.' },
  text: { file: FILES.sizes, small: ICON, full: 'The plain text as it is in the file.' },
  code: { file: FILES.stackPy, small: ICON, full: 'Source code with colors and line numbers.' },
  json: { file: FILES.stackJson, small: ICON, full: 'Every object and array has an arrow that collapses it.' },
  table: { file: FILES.planks, small: ICON, full: 'Rows and columns, with the column names above them.' },
};
