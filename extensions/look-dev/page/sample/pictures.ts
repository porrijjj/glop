/** The images in the examples, as all other files from the example that comes with Glopper, so none is here twice. */
import boat from '#example/game/assets/props/boat/sketch/boat-sketch.png?url&no-inline';
import boatNow from '#example/game/assets/props/boat/evidence/boat-drawn-side.png?url&no-inline';
import flap from '#example/game/assets/creatures/gull/sketch/flap.gif?url&no-inline';
import gullSketch from '#example/game/assets/creatures/gull/sketch/gull.png?url&no-inline';
import market from '#example/game/assets/props/barrel-stack/sketch/market.jpg?url&no-inline';
import glowcapSketch from '#example/game/assets/plants/glowcap/sketch/glowcap-sketch.png?url&no-inline';
import outline from '#example/game/assets/props/lantern/evidence/lantern-outline.png?url&no-inline';
import colours from '#example/game/assets/props/lantern/sketch/colours.png?url&no-inline';
import lantern from '#example/game/assets/props/lantern/sketch/lantern.png?url&no-inline';
import { fileOf } from './file-of.ts';

const picture = (path: string, url: string, width: number, height: number, bytes: number, more: object = {}) =>
  fileOf({ path, type: 'image', url, preview: url, width, height, bytes, ...more });

export const PICTURES = {
  lantern: picture('sketch/lantern-front.png', lantern, 640, 384, 21_155),
  lanternColors: picture('sketch/lantern-colors.png', colours, 540, 210, 2288),
  boat: picture('sketch/harbor-boat.png', boat, 640, 384, 26_742),
  boatNow: picture('evidence/boat-side.png', boatNow, 640, 384, 13_213),
  flap: picture('sketch/gull-flap.gif', flap, 240, 165, 32_542, { preview: gullSketch, moves: true }),
  gullSketch: picture('sketch/dock-gull.png', gullSketch, 640, 384, 19_258),
  market: picture('sketch/market.jpg', market, 640, 360, 13_858),
  glowcapSketch: picture('sketch/glowcap.png', glowcapSketch, 640, 384, 19_241),
  outline: picture('evidence/lantern-outline.png', outline, 560, 420, 7545),
};
