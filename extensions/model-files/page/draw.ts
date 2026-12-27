/** Draws the small picture of a model away from the page, which goes on meanwhile. */
import { PerspectiveCamera } from 'three';
import type { Brought } from './bring.ts';
import { read } from './read.ts';
import { Side } from './side.ts';
import { focus, frame, studio } from './studio.ts';

const WIDTH = 512;
const HEIGHT = 341;
const QUALITY = 0.9;

async function draw({ content, beside }: Brought): Promise<Blob> {
  const { renderer } = studio();
  const model = await read(content, beside, renderer);
  const side = new Side();
  side.put(model);
  side.begin(); // as it is first seen when it moves, which can be far from how it rests
  const { bounds } = side;
  const camera = new PerspectiveCamera(32, WIDTH / HEIGHT);
  frame(camera, bounds);
  focus(camera, bounds);
  studio().draw({
    model: model.scene,
    bounds,
    camera,
    aspect: WIDTH / HEIGHT,
    width: WIDTH,
    height: HEIGHT,
    light: 1,
    shadow: true,
    grid: undefined,
  });
  model.free();
  return studio().save(QUALITY);
}

addEventListener('message', ({ data }: MessageEvent<Brought>) => {
  void draw(data).then(postMessage, () => postMessage(null));
});
