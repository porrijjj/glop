/**
 * A picture seen through a frame, or two that move as one. At rest all of it shows, never larger than it is. Drag it or
 * use the middle button to move it. The wheel zooms where the pointer is.
 */
type Point = readonly [x: number, y: number];

/** How large the picture is drawn, and where in the frame. */
interface View {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}
/** A view with the room it was seen in, so it can be found again in another one. */
export interface Seen extends View {
  readonly room: Point;
}

/** What the buttons need to know. */
export interface Rest {
  /** Somebody zoomed or moved it. */
  readonly away: boolean;
  /** All of it shows at its actual size already. */
  readonly whole: boolean;
}

const CLOSEST = 16;
const SPEED = 0.0018;
/** How far a wheel turns for one line and one pixel, in pixels. A page is the height of the frame. */
const LINE = 16;
const far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Its edges can come as far as the middle of the frame, so it is never lost. */
const keep = (at: number, long: number, wide: number) => Math.min(wide / 2, Math.max(wide / 2 - long, at));

export class Lens {
  /** Each frame with the picture in it. */
  readonly #frames = new Map<HTMLElement, HTMLElement>();
  readonly #held = new Map<number, Point>();
  readonly #told = new Set<() => void>();
  readonly #resized = new ResizeObserver(() => this.#fit());
  #size: Point | undefined;
  #room: Point = [0, 0];
  #view: View | undefined;
  #back: Seen | undefined;
  #start: Point = [0, 0];
  #moved = false;
  #rest: Rest = { away: false, whole: true };
  #wheel = true;
  #pointing = false;

  constructor(seen?: Seen) {
    this.#back = seen;
  }

  /** Shows a picture in a frame. Gives back how to end that. */
  readonly open = (frame: HTMLElement, sheet: HTMLElement): (() => void) => {
    const controller = new AbortController();
    const { signal } = controller;
    this.#frames.set(frame, sheet);
    this.#give(frame);
    this.#resized.observe(frame);
    frame.addEventListener('wheel', this.#turn, { signal, passive: false }); // React's own can't keep the page from scrolling
    frame.addEventListener('pointerdown', this.#hold, { signal });
    frame.addEventListener('pointermove', this.#drag, { signal });
    frame.addEventListener('pointerup', this.#letGo, { signal });
    frame.addEventListener('pointercancel', this.#letGo, { signal });
    // Or the browser starts scrolling by itself
    frame.addEventListener('mousedown', (event) => event.button === 1 && event.preventDefault(), { signal });
    frame.addEventListener('dblclick', (event) => !this.#isTaken(event) && this.rest(), { signal });
    this.#fit();
    return () => {
      controller.abort();
      this.#resized.unobserve(frame);
      this.#frames.delete(frame);
    };
  };

  /** `wheel` is whether the wheel zooms, and it moves at rest too. While somebody is `pointing`, a click means that. */
  set({ wheel, pointing }: { readonly wheel: boolean; readonly pointing: boolean }): void {
    this.#wheel = wheel;
    this.#pointing = pointing;
  }

  /** How large the picture is. A new save keeps the view. */
  load(size: Point): void {
    this.#size = size;
    for (const frame of this.#frames.keys()) this.#give(frame);
    this.#fit();
  }

  /** The frame is as high as all of the picture needs. */
  #give(frame: HTMLElement): void {
    if (!this.#size) return;
    frame.style.setProperty('--wide', String(this.#size[0]));
    frame.style.setProperty('--high', String(this.#size[1]));
  }

  /** Shows all of it. */
  rest(): void {
    this.#view = undefined;
    this.#draw();
  }

  /** Shows it as large as it is. */
  actual(): void {
    this.#view = this.#middle(1);
    this.#draw();
  }

  /** What to come back to, or nothing at rest. */
  get seen(): Seen | undefined {
    return this.#view ? { ...this.#view, room: this.#room } : this.#back;
  }

  /** Shows it as it was seen then, or all of it. */
  goBack(seen?: Seen): void {
    this.#view = undefined;
    this.#back = seen;
    this.#fit();
  }

  /** Brings a spot into sight, given as shares of the picture. */
  show([x, y]: Point): void {
    if (!this.#view || !this.#size) return;
    const at: Point = [
      this.#view.x + x * this.#size[0] * this.#view.scale,
      this.#view.y + y * this.#size[1] * this.#view.scale,
    ];
    if (at[0] < 0 || at[1] < 0 || at[0] > this.#room[0] || at[1] > this.#room[1])
      this.#move(this.#room[0] / 2 - at[0], this.#room[1] / 2 - at[1]);
  }

  readonly now = (): Rest => this.#rest;
  readonly follow = (told: () => void): (() => void) => {
    this.#told.add(told);
    return () => this.#told.delete(told);
  };

  /** The frame has another size, or the picture has. What was in its middle stays there. */
  #fit(): void {
    const was = this.#room;
    const frame = [...this.#frames.keys()].find((one) => one.clientWidth > 0);
    if (!frame || !this.#size) return;
    const { width, height } = frame.getBoundingClientRect(); // half a pixel counts, where two stand side by side
    this.#room = [width, height];
    const from = this.#back ? { view: this.#back, room: this.#back.room } : { view: this.#view, room: was };
    if (from.view)
      this.#view = {
        scale: from.view.scale,
        x: from.view.x + (this.#room[0] - from.room[0]) / 2,
        y: from.view.y + (this.#room[1] - from.room[1]) / 2,
      };
    this.#back = undefined;
    this.#draw();
  }

  /** How large all of it fits. */
  #whole([width, height]: Point): number {
    return Math.min(this.#room[0] / width, this.#room[1] / height, 1);
  }

  #middle(scale: number): View | undefined {
    if (!this.#size) return undefined;
    const [width, height] = this.#size;
    return { scale, x: (this.#room[0] - width * scale) / 2, y: (this.#room[1] - height * scale) / 2 };
  }

  #draw(): void {
    if (!this.#size) return;
    const [width, height] = this.#size;
    const whole = this.#whole(this.#size);
    if (this.#view) {
      const { scale, x, y } = this.#view;
      this.#view = { scale, x: keep(x, width * scale, this.#room[0]), y: keep(y, height * scale, this.#room[1]) };
    }
    const view = this.#view ?? this.#middle(whole);
    if (!view) return;
    for (const sheet of this.#frames.values())
      Object.assign(sheet.style, {
        left: `${view.x}px`,
        top: `${view.y}px`,
        width: `${width * view.scale}px`,
        height: `${height * view.scale}px`,
      });
    const rest = { away: this.#view !== undefined, whole: whole === 1 };
    if (rest.away === this.#rest.away && rest.whole === this.#rest.whole) return;
    this.#rest = rest;
    for (const told of this.#told) told();
  }

  #zoom([x, y]: Point, by: number): void {
    const size = this.#size;
    const at = size && (this.#view ?? this.#middle(this.#whole(size)));
    if (!at) return;
    const scale = Math.min(CLOSEST, at.scale * by);
    const grown = scale / at.scale;
    this.#view =
      scale <= this.#whole(size) ? undefined : { scale, x: x - (x - at.x) * grown, y: y - (y - at.y) * grown };
    this.#draw();
  }

  #move(x: number, y: number): void {
    const at = this.#size && (this.#view ?? this.#middle(this.#whole(this.#size)));
    if (!at) return;
    this.#view = { scale: at.scale, x: at.x + x, y: at.y + y };
    this.#draw();
  }

  /** A pin in it does something else. */
  readonly #isTaken = ({ target }: Event) =>
    this.#pointing || (target instanceof Element && target.closest('button') !== null);

  readonly #turn = (event: WheelEvent) => {
    if (!this.#wheel || !(event.currentTarget instanceof HTMLElement)) return;
    event.preventDefault();
    const unit = [1, LINE, this.#room[1]][event.deltaMode] ?? 1;
    this.#zoom(within(event.currentTarget, [event.clientX, event.clientY]), Math.exp(-event.deltaY * unit * SPEED));
  };

  readonly #hold = (event: PointerEvent) => {
    const isMiddle = event.button === 1;
    if (event.button > 1 || (!isMiddle && this.#isTaken(event))) return;
    if (this.#held.size === 0) {
      this.#start = [event.clientX, event.clientY];
      this.#moved = false;
    }
    this.#held.set(event.pointerId, [event.clientX, event.clientY]);
  };

  readonly #drag = (event: PointerEvent) => {
    const frame = event.currentTarget;
    const was = this.#held.get(event.pointerId);
    const to: Point = [event.clientX, event.clientY];
    if (!was || !(frame instanceof HTMLElement) || (!this.#moved && far(this.#start, to) < 4)) return;
    if (!this.#wheel && !this.#view) return; // all of it shows until somebody asks for its actual size
    frame.setPointerCapture(event.pointerId);
    this.#moved = true;
    this.#held.set(event.pointerId, to);
    const other = [...this.#held].find(([id]) => id !== event.pointerId)?.[1];
    if (other)
      this.#zoom(
        within(frame, [(to[0] + other[0]) / 2, (to[1] + other[1]) / 2]),
        far(to, other) / (far(was, other) || 1), // a second finger
      );
    else this.#move(to[0] - was[0], to[1] - was[1]);
  };

  readonly #letGo = (event: PointerEvent) => this.#held.delete(event.pointerId);
}

function within(frame: HTMLElement, [x, y]: Point): Point {
  const { left, top } = frame.getBoundingClientRect();
  return [x - left, y - top];
}
