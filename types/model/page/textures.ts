import type { WebGLRenderer } from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

/** What unpacks the textures of a model. It starts our own worker in place of the one that three.js puts together in the page. */
export async function unpackTextures(renderer: WebGLRenderer): Promise<KTX2Loader> {
  const loader = new KTX2Loader().detectSupport(renderer);
  await loader.init();
  loader.workerPool.setWorkerCreator(() => {
    const worker = new Worker(new URL('unpack.eval.ts', import.meta.url), { type: 'module' });
    worker.postMessage({ type: 'init', config: loader.workerConfig, transcoderBinary: loader.transcoderBinary });
    return worker;
  });
  return loader;
}
