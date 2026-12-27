/** The models, the sound and the video in the examples. */
import footstep from '#extensions/look-dev/page/files/footstep.wav?url&no-inline';
import handle from '#extensions/look-dev/page/files/handle.glb?url&no-inline';
import lantern from '#extensions/look-dev/page/files/lantern.glb?url&no-inline';
import turn from '#extensions/look-dev/page/files/turn.webm?url&no-inline';
import turnStill from '#extensions/look-dev/page/files/turn.webp?url&no-inline';
import { fileOf } from './file-of.ts';

/** How loud the sound is all along. */
const WAVE = [
  0.6,
  0.49,
  0.35,
  0.24,
  0.22,
  0.18,
  0.19,
  0.16,
  0.1,
  0.11,
  0.09,
  0.06,
  0.06,
  0.04,
  0.04,
  0.04,
  0.25,
  0.21,
  0.18,
  0.13,
  0.1,
  0.09,
  0.07,
  0.05,
  0.05,
  0.04,
  0.04,
  0.04,
  0.02,
  0.02,
  0.01,
  0.02,
  0.02,
  0.02,
  0.01,
  0.02,
  0.01,
  0.02,
  0.02,
  0.02,
  ...Array.from({ length: 60 }, () => 0.01),
];

export const PLAYED = {
  model: fileOf({ path: 'build/lantern.glb', type: 'model', url: lantern, bytes: 20_416 }),
  handle: fileOf({ path: 'build/handle.glb', type: 'model', url: handle, bytes: 7276, moves: true }),
  turn: fileOf({
    path: 'build/boat-turn.webm',
    type: 'video',
    url: turn,
    preview: turnStill,
    bytes: 23_482,
    width: 320,
    height: 240,
  }),
  footstep: fileOf({
    path: 'build/pier-footstep.wav',
    type: 'sound',
    url: footstep,
    bytes: 7724,
    seconds: 0.6,
    more: { rate: 6400, wave: WAVE },
  }),
};
