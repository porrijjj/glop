/**
 * Unpacks the textures of models. The code that three.js uses for it writes some code of its own, which the page may not. So
 * it runs in this worker, whose file is the only one that may, and which can't ask anybody for anything.
 */
import BASIS from 'three/addons/libs/basis/basis_transcoder.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

/** What the worker of three.js is made of, which its types leave out. */
interface Made {
  readonly BasisFormat: object;
  readonly EngineFormat: object;
  readonly EngineType: object;
  readonly TranscoderFormat: object;
  readonly BasisWorker: () => void;
}
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- three.js has all of them, and no texture would unpack without
const { BasisFormat, BasisWorker, EngineFormat, EngineType, TranscoderFormat } = KTX2Loader as unknown as Made;

// The names it expects around it
Object.assign(globalThis, {
  BASIS,
  _BasisFormat: BasisFormat,
  _EngineFormat: EngineFormat,
  _EngineType: EngineType,
  _TranscoderFormat: TranscoderFormat,
});
BasisWorker();
