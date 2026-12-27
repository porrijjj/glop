/** From where models are seen: one view for all that stand beside each other, so they turn as one. */
import { PerspectiveCamera, Sphere, Vector3, type Box3 } from 'three';
import { awayFrom, focus, frame } from './studio.ts';

export type Point3 = readonly [x: number, y: number, z: number];
export interface View {
  readonly position: Point3;
  readonly target: Point3;
}

/** A model never needs more than five digits, and a comment stays short. */
export const short = (at: Vector3): [number, number, number] => [fine(at.x), fine(at.y), fine(at.z)];
const fine = (one: number) => Number(one.toPrecision(5));

export class Eye {
  readonly camera = new PerspectiveCamera(32, 1.5);
  readonly target = new Vector3();
  /** Somebody turned, moved or zoomed it. */
  isAway = false;
  /** There is a new room for it, so all of it has to fit there. */
  isNewRoom = true;
  /** Around everything, once something was there. */
  #around: { readonly center: Vector3; readonly radius: number; readonly far: number } | undefined;

  get view(): View {
    return { position: this.camera.position.toArray(), target: this.target.toArray() };
  }
  /** The same, as a comment says it. */
  get said(): { position: [number, number, number]; target: [number, number, number] } {
    return { position: short(this.camera.position), target: short(this.target) };
  }
  /** How large all of it is. */
  get radius(): number {
    return this.#around?.radius ?? 1;
  }

  /** Shows all of it from its usual side. */
  reset(all: Box3): void {
    this.isAway = false;
    if (all.isEmpty()) return;
    this.target.copy(frame(this.camera, all));
    this.#measure(all);
  }

  goTo(view: View): void {
    this.isAway = true;
    this.#face(view);
  }

  /** To that view, or to all of it, which the next fit shows. */
  goBack(view?: View): void {
    if (view) this.goTo(view);
    else {
      this.isAway = false;
      this.isNewRoom = true;
    }
  }

  /** After something came, or there is another room. The view stays when somebody has chosen it. */
  fit(all: Box3, aspect: number): void {
    this.camera.aspect = aspect;
    if (this.isNewRoom && !this.isAway) this.reset(all);
    else if (!all.isEmpty()) this.#settle(all);
  }

  #measure(all: Box3): void {
    const { center, radius } = all.getBoundingSphere(new Sphere());
    this.#around = { center, radius: radius || 1, far: awayFrom(this.camera, all) };
    focus(this.camera, all);
  }

  /**
   * A new save keeps the view, unless it made the model so big that you would be inside it, or so small that you would lose
   * it. Then you look from the same side, as far back as it needs.
   */
  #settle(all: Box3): void {
    const had = this.#shows();
    this.#measure(all);
    if (!had || this.#shows() || !this.#around) return;
    const { center, far } = this.#around;
    const position = this.camera.position.clone().sub(this.target).setLength(far).add(center);
    this.#face({ position: position.toArray(), target: center.toArray() });
  }

  #shows(): boolean {
    if (!this.#around) return false;
    const { center, radius, far } = this.#around;
    const now = this.camera.position.distanceTo(center);
    return now > radius && now < far * 6;
  }

  #face({ position, target }: View): void {
    this.camera.position.set(...position);
    this.target.set(...target);
    this.camera.lookAt(this.target);
  }
}
