/** Draws the models of a stage with the pictures of the screen. */
import type { Box3, PerspectiveCamera } from 'three';
import type { Model } from './read.ts';
import type { Side } from './side.ts';
import { studio } from './studio.ts';
import { colorOf, dress, type Surface } from './surfaces.ts';

/** How models are drawn. */
export interface Look {
  readonly surface: Surface;
  /** In percent, for the light and what is behind the model. */
  readonly light: number;
  readonly grid: boolean;
}
/** The light a model is seen in first. */
export const LIGHT = 76;

const SHARPEST = 2;

interface Shown {
  readonly model: Model;
  readonly canvas: HTMLCanvasElement;
  readonly aspect: number;
  readonly bounds: Box3;
}

export class Painter {
  #look: Look = { surface: 'Materials', light: LIGHT, grid: false };
  #needs = false;
  #busy = false;
  #waiting: (() => void)[] = [];
  readonly #sides: readonly Side[];
  readonly #camera: PerspectiveCamera;
  readonly #painted: () => void;

  /** `painted` hears of each picture, to put what lies over it in its place. */
  constructor(sides: readonly Side[], camera: PerspectiveCamera, painted: () => void) {
    this.#sides = sides;
    this.#camera = camera;
    this.#painted = painted;
  }

  /** Another look for all of them, or this one on a new canvas. */
  dress(look = this.#look): void {
    this.#look = look;
    for (const { model, canvas } of this.#sides) {
      if (model) dress(model, look.surface);
      canvas?.style.setProperty('--tone', `${look.light}%`); // it shows through the picture
    }
    this.ask();
  }

  /** Builds what one needs to be drawn. A page that draws before that is done stands still. */
  async prepare(model: Model): Promise<void> {
    dress(model, this.#look.surface);
    await studio().prepare(model.scene, this.#camera);
  }

  /** Draws with the next picture of the screen, once however often this is asked. */
  ask(): void {
    if (!this.#needs && !this.#busy) requestAnimationFrame(() => void this.#draw());
    this.#needs = true;
  }

  /** Until the next picture can be seen, or never will be. */
  next(): Promise<void> {
    this.ask();
    return new Promise((resolve) => {
      this.#waiting.push(resolve);
    });
  }

  /** Nobody waits any longer. */
  letGo(): void {
    const waiting = this.#waiting;
    this.#waiting = [];
    for (const seen of waiting) seen();
  }

  async #draw(): Promise<void> {
    this.#needs = false;
    const shown = this.#sides.flatMap(({ model, canvas, aspect, bounds }) =>
      model && canvas && aspect !== undefined ? [{ model, canvas, aspect, bounds }] : [],
    );
    if (shown.length === 0 || !this.#sides.every((side) => side.settled)) return;
    this.#busy = true;
    const pictures = shown.map((side) => ({ canvas: side.canvas, picture: this.#picture(side) }));
    this.#painted();
    // The first one can take long to draw, and the page would stand still when it is shown before that is done
    const isFirst = this.#waiting.length > 0;
    if (isFirst) await studio().finished();
    for (const { canvas, picture } of pictures) canvas.getContext('bitmaprenderer')?.transferFromImageBitmap(picture);
    this.letGo();
    if (!isFirst) await studio().finished();
    this.#busy = false;
    if (this.#needs) requestAnimationFrame(() => void this.#draw());
  }

  #picture({ model, canvas, aspect, bounds }: Shown): ImageBitmap {
    const sharp = Math.min(SHARPEST, devicePixelRatio);
    const { surface, light, grid } = this.#look;
    this.#camera.aspect = aspect;
    this.#camera.updateProjectionMatrix();
    studio().draw({
      model: model.scene,
      bounds,
      camera: this.#camera,
      width: Math.max(1, Math.floor(canvas.clientWidth * sharp)),
      height: Math.max(1, Math.floor(canvas.clientHeight * sharp)),
      light: (light / LIGHT) ** 1.6,
      shadow: surface !== 'Silhouette',
      grid: grid ? colorOf(light < 50 ? 'floor-light' : 'floor-dark') : undefined,
    });
    return studio().take();
  }
}
