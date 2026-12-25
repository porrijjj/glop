/** Shows one model, or two that are seen by one camera and move together. It knows nothing of the page around it. */
import { Box3, Vector2 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Spot } from '#calls/shapes/activity.ts';
import type { Given } from '#page/pieces/file-type.ts';
import { Eye, short, type Point3, type View } from './eye.ts';
import { Movement } from './movement.ts';
import { Places } from './places.ts';
import { Painter, type Look } from './painter.ts';
import type { Model } from './read.ts';
import { nameOf, Side, UNNAMED } from './side.ts';

/** What a comment can say about a place on it, and about a moment. */
export interface Place {
  readonly position?: Point3 | undefined;
  readonly object?: string | undefined;
  /** From where somebody saw it. */
  readonly camera?: View | undefined;
  readonly time?: number | undefined;
  readonly until?: number | undefined;
  readonly clip?: string | undefined;
}
/** What to come back to. */
export interface Seen {
  readonly view?: View | undefined;
  readonly clip?: string | undefined;
  readonly time?: number | undefined;
}

/** What the buttons and choices around it need to know. */
export interface Now {
  readonly playing: boolean;
  readonly seconds: number;
  readonly clips: readonly string[];
  readonly clip: string | undefined;
  /** What can be hidden: the objects of the model, or those that both have. */
  readonly objects: readonly string[];
}

/** A comment about a moment shows this long before and after it, in seconds. */
const AROUND = 0.12;
const inMilliseconds = (seconds: number) => Math.round(seconds * 1000) / 1000;

export class Stage {
  readonly movement: Movement;
  readonly #eye = new Eye();
  readonly #sides: readonly Side[];
  readonly #pins: Places;
  readonly #painter: Painter;
  readonly #sizes = new ResizeObserver(() => this.#resized());
  readonly #told = new Set<() => void>();
  #now: Now = { playing: false, seconds: 0, clips: [], clip: undefined, objects: [] };
  #hidden: ReadonlySet<string> = new Set();
  #places: ReadonlyMap<string, Place> = new Map();
  #back: Seen | undefined;
  #given: Pick<Given, 'wheel' | 'stands'> = { wheel: true, stands: 'alone' };

  constructor(count: 1 | 2, before?: Seen) {
    this.#sides = Array.from({ length: count }, () => new Side());
    this.#back = before;
    this.movement = new Movement(
      (seconds) => {
        for (const side of this.#sides) side.pose(seconds);
        this.#painter.ask();
      },
      () => this.#tell({}),
    );
    this.#painter = new Painter(this.#sides, this.#eye.camera, () => this.#pins.place());
    this.#pins = new Places(
      (pin) => this.#placeOf(pin),
      () => {
        const pieces = this.#sides[0]?.model?.objects.flatMap((one) => one.pieces);
        return pieces && { camera: this.#eye.camera, pieces, radius: this.#eye.radius };
      },
    );
  }

  readonly now = (): Now => this.#now;
  readonly follow = (told: () => void): (() => void) => {
    this.#told.add(told);
    return () => this.#told.delete(told);
  };
  #tell(change: Partial<Now>): void {
    this.#now = { ...this.#now, playing: this.movement.playing, seconds: this.movement.seconds, ...change };
    for (const told of this.#told) told();
  }

  /** Draws a side on a canvas. Gives back how to end that. The canvas keeps its last picture. */
  open(n: number, canvas: HTMLCanvasElement): () => void {
    const side = this.#sides[n];
    if (!side) return () => {};
    const controls = new OrbitControls(this.#eye.camera, canvas);
    controls.target = this.#eye.target;
    controls.enableZoom = this.#given.wheel;
    canvas.style.touchAction = ''; // its class says what a finger does
    controls.addEventListener('change', () => {
      this.#eye.isAway = true;
      this.#painter.ask();
    });
    Object.assign(side, { canvas, controls });
    this.#eye.isNewRoom = true;
    this.#sizes.observe(canvas);
    this.#painter.dress();
    return () => {
      controls.dispose();
      this.#sizes.unobserve(canvas);
      Object.assign(side, { canvas: undefined, controls: undefined });
    };
  }

  /** The element with the pins. Each says which it is as `data-pin`. */
  hold(layer: HTMLElement): () => void {
    this.#pins.layer = layer;
    this.#pins.place();
    // The wheel does the same over a pin
    const pass = (event: WheelEvent) => {
      if (this.#given.wheel) event.preventDefault();
      this.#sides[0]?.canvas?.dispatchEvent(new WheelEvent('wheel', event));
    };
    layer.addEventListener('wheel', pass, { passive: false });
    return () => {
      this.#pins.end();
      layer.removeEventListener('wheel', pass);
    };
  }

  /** How the models stand, whether the wheel zooms, and whether a movement starts over at its end. */
  set({ repeats, ...given }: Pick<Given, 'wheel' | 'repeats' | 'stands'>): void {
    if (given.stands !== this.#given.stands) this.newRoom();
    this.#given = given;
    for (const { controls } of this.#sides) if (controls) controls.enableZoom = given.wheel;
    this.movement.repeats = repeats;
  }

  /** Two are only shown once both are there, or the first would change its size. */
  async show(n: number, model: Model, signal: AbortSignal): Promise<void> {
    await this.#painter.prepare(model);
    const side = this.#sides[n];
    if (signal.aborted || !side) {
      model.free();
      return;
    }
    const old = side.put(model);
    side.hide(this.#hidden);
    this.#clips();
    this.#fit();
    await this.#painter.next();
    old?.free();
  }

  /** It never comes, so the other one is shown alone. */
  fail(n: number): void {
    const side = this.#sides[n];
    if (side) side.settled = true;
    this.#fit();
    this.#painter.ask();
  }

  /** Gives a model back. What was drawn stays, and so does the view. */
  rest(n: number): void {
    this.movement.pause();
    this.#sides[n]?.put()?.free();
    this.#painter.letGo();
  }

  dress(look: Look): void {
    this.#painter.dress(look);
  }

  hide(names: ReadonlySet<string>): void {
    this.#hidden = names;
    for (const side of this.#sides) side.hide(names);
    this.#painter.ask();
  }

  /** The places of the pins, by their ID. */
  point(places: ReadonlyMap<string, Place>): void {
    this.#places = places;
    this.#pins.place();
  }

  /** Shows all of it from its usual side. */
  readonly reset = (): void => {
    this.#eye.reset(this.#box());
    this.#painter.ask();
  };

  readonly choose = (clip: string): void => this.#play(clip);

  /** Shows it as somebody saw it who said something about it. */
  goTo({ camera, time, clip = this.#now.clip }: Place): void {
    if (!this.#sides[0]?.model) {
      this.#back = { view: camera, clip, time };
      return;
    }
    if (camera) this.#eye.goTo(camera);
    this.#painter.ask();
    // A newer save may not have that movement any more
    if (time === undefined || clip === undefined || !this.#now.clips.includes(clip)) return;
    if (clip !== this.#now.clip) this.#play(clip);
    this.movement.seek(Math.min(time, this.movement.seconds));
  }

  /** The place under the pointer, as a comment says it. None beside the model. */
  pick({ clientX, clientY, currentTarget }: { clientX: number; clientY: number; currentTarget: Element }) {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const at = new Vector2(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2);
    const hit = this.#sides[0]?.pick(at, this.#eye.camera);
    return (
      hit && {
        position: short(hit.point),
        ...(hit.object !== '' && { object: hit.object }),
        camera: this.#eye.view,
        ...(this.#now.clip !== undefined && this.moment(this.movement.now)),
      }
    );
  }

  /** A moment or a stretch, as a comment says it. */
  moment(from: number, until?: number): Spot {
    const { clip } = this.#now;
    return {
      time: inMilliseconds(from),
      ...(until !== undefined && { until: inMilliseconds(until) }),
      ...(clip !== undefined && clip !== UNNAMED && { clip }),
    };
  }

  /** Whether a comment about a moment is about what plays now. */
  isOfClip = ({ clip }: Place): boolean => clip === undefined || clip === this.#now.clip;

  /** Whether a comment is about an object that is hidden. */
  hides = ({ object }: Place): boolean => {
    const own = this.#sides[0]?.model?.objects.filter(({ called }) => object !== undefined && called.has(object)) ?? [];
    return own.length > 0 && own.every(({ name }) => this.#hidden.has(name));
  };

  get seen(): Seen {
    const { isAway, view } = this.#eye;
    return this.#back ?? { ...(isAway && { view }), clip: this.#now.clip, time: this.movement.now };
  }

  /** The files stand another way, or the window has another size, so all of it is fitted again. When only a side bar takes some of the room, it keeps its size. */
  readonly newRoom = (): void => {
    this.#eye.isNewRoom = true;
  };

  #placeOf(pin: string): Point3 | undefined {
    const place = this.#places.get(pin);
    if (!place?.position || this.hides(place) || !this.isOfClip(place)) return undefined;
    const isThen = place.time === undefined || this.#now.clip === undefined;
    return isThen || Math.abs(this.movement.now - place.time) <= AROUND ? place.position : undefined;
  }

  /** The movements of all models here, and what can be hidden. One that was chosen before stays, at its moment. */
  #clips(): void {
    const models = this.#sides.flatMap(({ model }) => model ?? []);
    const clips = [...new Set(models.flatMap((model) => model.clips.map(nameOf)))];
    const { clip, time } = this.#back ?? { clip: this.#now.clip, time: this.movement.now };
    this.#tell({ clips, objects: sharedBy(models) });
    if (clip === undefined || clips.includes(clip)) this.#play(clip ?? clips[0], time);
    else this.#play(clips[0]);
  }

  #play(clip: string | undefined, at = 0): void {
    this.movement.load(Math.max(...this.#sides.map((side) => side.play(clip))), at);
    this.#tell({ clip });
  }

  #resized(): void {
    if (this.#eye.isNewRoom) this.#fit();
    this.#painter.ask();
  }

  /** Fits everything around the models that are there now, once their canvas has a size. */
  #fit(): void {
    const aspect = this.#sides.find((side) => side.aspect !== undefined)?.aspect;
    if (aspect === undefined || !this.#sides.some(({ model }) => model)) return;
    if (this.#back?.view) this.#eye.goTo(this.#back.view);
    this.#eye.fit(this.#box(), aspect);
    if (!this.#sides.every(({ settled }) => settled)) return;
    this.#back = undefined;
    this.#eye.isNewRoom = false;
  }

  #box(): Box3 {
    const all = new Box3();
    for (const { model } of this.#sides) if (model) all.union(model.bounds);
    return all;
  }
}

/** Two can hide one object only when both have it, and nobody can say that of two without a name. */
function sharedBy([first, second]: readonly Model[]): string[] {
  const all = first?.objects ?? [];
  if (all.length < 2 && (second?.objects.length ?? 0) < 2) return [];
  const names = second && new Set(second.objects.map(({ name }) => name));
  return all.filter(({ name, given }) => !names || (given !== '' && names.has(name))).map(({ name }) => name);
}
