/** Puts the pins of comments where they are about, and dims those that lie behind the model. */
import { Raycaster, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import type { Point3 } from './eye.ts';
import { isMesh } from './read.ts';

/** What is there to see now. */
interface Scene {
  readonly camera: PerspectiveCamera;
  readonly pieces: readonly Object3D[];
  /** How large the model is. */
  readonly radius: number;
}

/** How many corners of a model one step looks at, and how long all steps of one picture may take. */
const CORNERS = 60_000;
const MOMENT = 4;

export class Places {
  /** The element that holds them. */
  layer: HTMLElement | undefined;
  #due: HTMLElement[] = [];
  #testing: Generator<void, boolean> | undefined;
  #frame: number | undefined;
  readonly #placeOf: (pin: string) => Point3 | undefined;
  readonly #scene: () => Scene | undefined;

  /** `placeOf` says nothing for a pin that isn't there to see, such as one about another moment. */
  constructor(placeOf: (pin: string) => Point3 | undefined, scene: () => Scene | undefined) {
    this.#placeOf = placeOf;
    this.#scene = scene;
  }

  /** After the camera or the model moved, or there are other pins. */
  place(): void {
    const scene = this.#scene();
    if (!this.layer || !scene) return;
    const pins = [...this.layer.children].filter((one) => one instanceof HTMLElement);
    for (const pin of pins) {
      const at = this.#placeOf(pin.dataset['pin'] ?? '');
      const { x, y, z } = new Vector3(...(at ?? [2, 2, 2])).project(scene.camera);
      pin.hidden = at === undefined || [Math.abs(x), Math.abs(y), z].some((one) => one > 1);
      pin.style.left = `${(x + 1) * 50}%`;
      pin.style.top = `${(1 - y) * 50}%`;
    }
    const seen = pins.filter((pin) => pin.hidden !== true);
    this.#due = [...this.#due.filter((pin) => seen.includes(pin)), ...seen.filter((pin) => !this.#due.includes(pin))];
    this.#testing = undefined;
    if (this.#due.length > 0) this.#frame ??= requestAnimationFrame(this.#test);
  }

  end(): void {
    if (this.#frame !== undefined) cancelAnimationFrame(this.#frame);
    this.#frame = undefined;
    this.#due = [];
    this.#testing = undefined;
    this.layer = undefined;
  }

  /**
   * It looks at all triangles of the model, so it is done a few milliseconds at a time. Each pin takes its turn, and one
   * that isn't done yet keeps what it had.
   */
  readonly #test = (): void => {
    this.#frame = undefined;
    const scene = this.#scene();
    if (!scene) return;
    const end = performance.now() + MOMENT;
    for (let pin = this.#due[0]; pin && performance.now() < end; pin = this.#due[0]) {
      const at = this.#placeOf(pin.dataset['pin'] ?? '');
      this.#testing ??= at && isBehind(at, scene);
      const { done = true, value = false } = this.#testing?.next() ?? {};
      if (!done) continue;
      pin.toggleAttribute('data-behind', value);
      this.#due.shift();
      this.#testing = undefined;
    }
    if (this.#due.length > 0) this.#frame = requestAnimationFrame(this.#test);
  };
}

/** Stops after some corners each time, so whoever asks can let the page go on. */
function* isBehind(place: Point3, { camera, pieces, radius }: Scene): Generator<void, boolean> {
  const at = new Vector3(...place);
  const far = at.distanceTo(camera.position);
  const way = at.sub(camera.position).normalize();
  const ray = new Raycaster(camera.position.clone(), way, 0, Math.max(0, far - radius * 0.02));
  for (const piece of pieces) {
    if (!isMesh(piece)) continue;
    const { geometry } = piece;
    const { start, count } = geometry.drawRange;
    const all = (geometry.index ?? geometry.getAttribute('position')).count;
    for (let from = 0; from < all; from += CORNERS) {
      geometry.setDrawRange(from, CORNERS);
      const isHit = ray.intersectObject(piece, false).length > 0;
      geometry.setDrawRange(start, count);
      if (isHit) return true;
      yield;
    }
  }
  return false;
}
