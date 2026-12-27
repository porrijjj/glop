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

const ICON = 'Cards and tiles preview the opening lines. Rows show the file type icon.';

export const SAMPLES: Readonly<Record<string, Sample>> = {
  image: {
    file: FILES.boat,
    small: 'Cards show the full image. Tiles and rows crop to fill, so edges may be clipped.',
    within: 'The image alone, without a frame or toolbar. Click to open in full view.',
    full: 'Scrolling moves past the image here. In full screen, scroll to zoom and drag to pan.',
    moving: {
      name: 'Animated image',
      about: 'Cards and tiles show a GIF badge. Full view plays continuously.',
      file: FILES.flap,
      says: { card: 'Plays on hover', tile: 'Plays on hover', row: 'Never plays' },
    },
  },
  model: {
    file: FILES.model,
    small: 'Preview image of the model. On cards and tiles, hovering loads the interactive model so you can rotate it.',
    says: { card: 'Drag to rotate', tile: 'Drag to rotate', row: 'Static preview' },
    within: 'Drag to rotate the model. Scrolling moves past it.',
    full: 'Drag to rotate; scrolling moves past here and zooms in full screen. Each numbered pin marks a comment on that point of the surface.',
    comments: [
      { who: 'theo', text: 'The glass should bulge less here.', spot: { position: [0.1, 0.25, 0.134] } },
      { who: 'iris', text: 'More dents along this edge.', spot: { position: [0.18, 0.09, 0.05] } },
    ],
    moving: {
      name: 'Animated model',
      about: 'Full view includes the media player, with a menu to switch between the model’s animations.',
      file: FILES.handle,
      says: { card: 'Plays on hover', tile: 'Plays on hover', row: 'Never plays' },
    },
    more: [
      {
        name: 'Display options',
        about:
          'Rendering, lighting, and grid settings apply to all 3D models. Object visibility applies only to this file.',
        file: FILES.model,
        side: 'options',
      },
      {
        name: 'Model comparison',
        about: 'Rotating or zooming one model moves the other in sync.',
        file: FILES.model,
        other: { own: 'Whole', name: 'Handle', file: FILES.handle, way: 'beside' },
      },
    ],
  },
  sound: {
    file: FILES.footstep,
    small: 'Shows the waveform and duration. Click to play from the start; never plays on hover.',
    says: { card: 'Click to play or stop', tile: 'Click to play or stop', row: 'Click anywhere on the waveform' },
    within: 'Same waveform player as on a card, sized to the document width.',
    full: 'Shows the waveform above the media player. Numbered pins mark comments on a time range or a single moment.',
    comments: [{ who: 'iris', text: 'The board creaks too long.', spot: { time: 0.1, until: 0.18 } }],
  },
  video: {
    file: FILES.turn,
    small: 'Preview frame with a play badge on cards and tiles.',
    says: { card: 'Plays muted on hover', tile: 'Plays muted on hover', row: 'Never plays' },
    within: 'Plays inline with native video controls.',
    full: 'Video above the media player, with numbered pins for comments on specific moments. Click a pin to jump to that frame and highlight its spot.',
    comments: [
      {
        who: 'iris',
        text: 'The stripe is brighter than on the drawing.',
        spot: { time: 1, box: [0.46, 0.38, 0.17, 0.16] },
      },
    ],
  },
  markdown: { file: FILES.notes, small: ICON, full: 'Formatted document with its inline image.' },
  text: { file: FILES.sizes, small: ICON, full: 'Plain text shown as written.' },
  code: { file: FILES.stackPy, small: ICON, full: 'Syntax-highlighted source code with line numbers.' },
  json: { file: FILES.stackJson, small: ICON, full: 'Formatted JSON where each object and array can be collapsed.' },
  table: { file: FILES.planks, small: ICON, full: 'Rows and columns with a header row.' },
};
