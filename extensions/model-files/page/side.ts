/** One of the models on a stage, with the canvas it is seen on. */
import {
  AnimationMixer,
  Box3,
  Raycaster,
  type AnimationAction,
  type Object3D,
  type PerspectiveCamera,
  type Vector2,
  type Vector3,
} from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Model } from './read.ts';

/** A movement whose file gives it no name. */
export const UNNAMED = 'Animation';
export const nameOf = ({ name }: { readonly name: string }) => name || UNNAMED;

interface Picked {
  readonly point: Vector3;
  /** Empty when nothing there has a name. */
  readonly object: string;
}

export class Side {
  canvas: HTMLCanvasElement | undefined;
  controls: OrbitControls | undefined;
  /** It is there, or never comes, so the other one needn't wait. */
  settled = false;
  #model: Model | undefined;
  #mixer: AnimationMixer | undefined;
  #action: AnimationAction | undefined;
  #bounds: Box3 | undefined;

  get model(): Model | undefined {
    return this.#model;
  }
  /** Gives the model back that was there, which whoever asks has to free. */
  put(model?: Model): Model | undefined {
    const old = this.#model;
    this.#model = model;
    this.#mixer = model && new AnimationMixer(model.scene);
    this.#action = undefined;
    this.#bounds = undefined;
    this.settled = model !== undefined;
    return old;
  }

  /** The room it takes as it is first seen, which is at the start of its movement. It stays the same while it moves. */
  get bounds(): Box3 {
    if (!this.#bounds && this.#model) this.#bounds = new Box3().setFromObject(this.#model.scene);
    return this.#bounds ?? new Box3();
  }

  /** How wide it is for its height, once it has a size. */
  get aspect(): number | undefined {
    const { clientWidth: width = 0, clientHeight: height = 0 } = this.canvas ?? {};
    return width > 0 && height > 0 ? width / height : undefined;
  }

  /** Gives back how long that movement is. */
  play(clip: string | undefined): number {
    this.#mixer?.stopAllAction();
    const found = this.#model?.clips.find((one) => nameOf(one) === clip);
    this.#action = found && this.#mixer?.clipAction(found);
    this.#action?.play();
    return found?.duration ?? 0;
  }

  /** Stands as its first movement begins. */
  begin(): void {
    const [first] = this.#model?.clips ?? [];
    this.play(first && nameOf(first));
    this.pose(0);
  }

  pose(seconds: number): void {
    if (!this.#action) return;
    this.#action.time = Math.min(seconds, this.#action.getClip().duration);
    this.#mixer?.update(0);
  }

  /** Hiding an object itself would hide those attached to it too, so each is left out of what the camera and the pointer see. */
  hide(names: ReadonlySet<string>): void {
    for (const { name, pieces } of this.#model?.objects ?? [])
      for (const piece of pieces) piece.layers.mask = names.has(name) ? 0 : 1;
  }

  /** What is seen at a point of the canvas: where, and the name of its object. */
  pick(at: Vector2, camera: PerspectiveCamera): Picked | undefined {
    if (!this.#model) return undefined;
    const ray = new Raycaster();
    ray.setFromCamera(at, camera);
    const [hit] = ray.intersectObject(this.#model.scene, true);
    if (!hit) return undefined;
    const own = this.#model.objects.find(({ pieces }) => pieces.includes(hit.object));
    return { point: hit.point, object: own && own.given !== '' ? own.given : namedAbove(hit.object) };
  }
}

function namedAbove(one: Object3D | null): string {
  return one ? one.name || namedAbove(one.parent) : '';
}

/** Two can hide one object only when both have it, and nobody can say that of two without a name. */
export function sharedBy([first, second]: readonly Model[]): string[] {
  const all = first?.objects ?? [];
  if (all.length < 2 && (second?.objects.length ?? 0) < 2) return [];
  const names = second && new Set(second.objects.map(({ name }) => name));
  return all.filter(({ name, given }) => !names || (given !== '' && names.has(name))).map(({ name }) => name);
}
