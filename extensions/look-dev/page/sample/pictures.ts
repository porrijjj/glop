/** The images in the examples. */
import boat from '#extensions/look-dev/page/files/boat.webp?url&no-inline';
import boatBuilt from '#extensions/look-dev/page/files/boat-built.webp?url&no-inline';
import colors from '#extensions/look-dev/page/files/colors.webp?url&no-inline';
import flap from '#extensions/look-dev/page/files/flap.gif?url&no-inline';
import flapStill from '#extensions/look-dev/page/files/flap.webp?url&no-inline';
import gull from '#extensions/look-dev/page/files/gull.webp?url&no-inline';
import lantern from '#extensions/look-dev/page/files/lantern.webp?url&no-inline';
import outline from '#extensions/look-dev/page/files/outline.webp?url&no-inline';
import { fileOf } from './file-of.ts';

const picture = (path: string, url: string, width: number, height: number, bytes: number, more: object = {}) =>
  fileOf({ path, type: 'image', url, preview: url, width, height, bytes, ...more });

export const PICTURES = {
  lantern: picture('sketch/lantern-front.webp', lantern, 640, 384, 9278),
  colors: picture('sketch/lantern-colors.webp', colors, 540, 210, 3064),
  outline: picture('evidence/lantern-outline.webp', outline, 560, 420, 5412),
  boat: picture('sketch/harbor-boat.webp', boat, 640, 384, 11_624),
  boatBuilt: picture('build/boat-side.webp', boatBuilt, 640, 384, 7088),
  gull: picture('sketch/dock-gull.webp', gull, 640, 384, 6806),
  flap: picture('sketch/gull-flap.gif', flap, 160, 110, 18_925, { preview: flapStill, moves: true }),
};
