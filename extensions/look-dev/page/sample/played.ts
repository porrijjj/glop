/** The models, sounds and videos in the examples. */
import glowcap from '#example/game/assets/plants/glowcap/build/glowcap.glb?url&no-inline';
import glowcapTall from '#example/game/assets/plants/glowcap-tall/build/glowcap.glb?url&no-inline';
import gullModel from '#example/game/assets/creatures/gull/live/gull.glb?url&no-inline';
import turn from '#example/game/assets/props/boat/paint/turn.webm?url&no-inline';
import crate from '#example/game/assets/noises/crate-landing/mix/crate.wav?url&no-inline';
import { fileOf } from './file-of.ts';

/** How loud the sound is all along. */
const WAVE = [
  0.43, 0.86, 0.83, 0.62, 0.58, 0.47, 0.39, 0.37, 0.35, 0.43, 0.33, 0.36, 0.22, 0.17, 0.17, 0.16, 0.17, 0.19, 0.14,
  0.14, 0.11, 0.11, 0.09, 0.08, 0.08, 0.08, 0.07, 0.07, 0.06, 0.07, 0.06, 0.05, 0.05, 0.04, 0.03, 0.03, 0.03, 0.03,
  0.02, 0.02, 0.02, 0.02, 0.24, 0.19, 0.13, 0.1, 0.06, 0.04, 0.03, 0.03, 0.02, 0.02, 0.05, 0.18, 0.11, 0.08, 0.06, 0.06,
  0.05, 0.03, 0.04, 0.03, 0.03, 0.02, 0.03, 0.02, 0.15, 0.11, 0.07, 0.05, 0.05, 0.04, 0.03, 0.03, 0.03, 0.02, 0.02,
  0.01, 0.08, 0.1, 0.06, 0.04, 0.03, 0.03, 0.02, 0.02, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.07, 0.06, 0.04, 0.03,
  0.03, 0.02, 0.01, 0.01, 0.01, 0, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0, 0.01, 0.01, 0.01, 0, 0.05, 0.05, 0.03, 0.02,
  0.02, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0, 0, 0, 0, 0, 0, 0, 0, 0.04, 0.03, 0.02, 0.01, 0.01, 0.01, 0.01, 0,
  0, 0, 0, 0, 0.01, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

export const PLAYED = {
  glowcap: fileOf({ path: 'build/glowcap.glb', type: 'model', url: glowcap, bytes: 30_296 }),
  glowcapTall: fileOf({ path: 'build/glowcap-tall.glb', type: 'model', url: glowcapTall, bytes: 56_596 }),
  gullModel: fileOf({ path: 'rehearse/gull.glb', type: 'model', url: gullModel, bytes: 68_740, moves: true }),
  turn: fileOf({ path: 'paint/boat-turn.webm', type: 'video', url: turn, bytes: 44_957, width: 320, height: 240 }),
  crate: fileOf({
    path: 'mix/crate-landing.wav',
    type: 'sound',
    url: crate,
    bytes: 19_244,
    seconds: 1.5,
    more: { rate: 6400, wave: WAVE },
  }),
};
