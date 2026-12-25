/** Draws the small picture of a model away from the page, which goes on meanwhile. */
import { PerspectiveCamera } from 'three';
import { read } from './read.ts';
import { focus, frame, studio } from './studio.ts';

const WIDTH = 512;
const HEIGHT = 341;
const QUALITY = 0.9;

interface Asked {
  readonly content: Blob;
  readonly beside: ReadonlyMap<string, Blob>;
}

async function draw({ content, beside }: Asked): Promise<Blob> {
  const { renderer } = studio();
  const { scene, bounds, free } = await read(content, beside, renderer);
  const camera = new PerspectiveCamera(32, WIDTH / HEIGHT);
  frame(camera, bounds);
  focus(camera, bounds);
  studio().draw({
    model: scene,
    bounds,
    camera,
    width: WIDTH,
    height: HEIGHT,
    light: 1,
    shadow: true,
    grid: undefined,
  });
  free();
  return studio().save(QUALITY);
}

addEventListener('message', ({ data }: MessageEvent<Asked>) => {
  void draw(data).then(postMessage, () => postMessage(null));
});
