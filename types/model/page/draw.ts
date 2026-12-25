/** Draws the small picture of a model away from the page, which goes on meanwhile. */
import { Box3, PerspectiveCamera } from 'three';
import type { Brought } from './bring.ts';
import { read } from './read.ts';
import { focus, frame, studio } from './studio.ts';

const WIDTH = 512;
const HEIGHT = 341;
const QUALITY = 0.9;

async function draw({ content, beside }: Brought): Promise<Blob> {
  const { renderer } = studio();
  const { scene, free } = await read(content, beside, renderer);
  const bounds = new Box3().setFromObject(scene);
  const camera = new PerspectiveCamera(32, WIDTH / HEIGHT);
  frame(camera, bounds);
  focus(camera, bounds);
  studio().draw({
    model: scene,
    bounds,
    camera,
    aspect: WIDTH / HEIGHT,
    width: WIDTH,
    height: HEIGHT,
    light: 1,
    shadow: true,
    grid: undefined,
  });
  free();
  return studio().save(QUALITY);
}

addEventListener('message', ({ data }: MessageEvent<Brought>) => {
  void draw(data).then(postMessage, () => postMessage(null));
});
