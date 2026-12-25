/**
 * Where every model is drawn: one drawing surface with a light, a floor and a grid. A browser allows only about 16
 * surfaces, and each is slow to make and to give back, so all models share this one and get their picture from it.
 */
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  GridHelper,
  Mesh,
  PCFShadowMap,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  Sphere,
  Vector3,
  WebGLRenderer,
  type Box3,
  type Object3D,
  type PerspectiveCamera,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface Shot {
  readonly model: Object3D;
  readonly bounds: Box3;
  readonly camera: PerspectiveCamera;
  /** Set just before it is drawn, as the pictures of one camera can differ in it. */
  readonly aspect: number;
  /** In pixels of the screen. */
  readonly width: number;
  readonly height: number;
  /** How bright it is. 1 is as usual. */
  readonly light: number;
  readonly shadow: boolean;
  /** The color of the grid, or nothing without one. */
  readonly grid: string | undefined;
}

/** From where a model is seen first. */
const SIDE = new Vector3(0.62, 0.34, 1).normalize();
/** A little room around it. */
const ROOM = 0.94;

/** Turns the camera to all of a box from its usual side, or from the side it looks from now. Gives back its middle. */
export function frame(camera: PerspectiveCamera, box: Box3, side: Vector3 = SIDE): Vector3 {
  const middle = box.getCenter(new Vector3());
  camera.position.copy(side);
  camera.lookAt(0, 0, 0);
  camera.position.copy(middle).addScaledVector(side, awayFrom(camera, box));
  return middle;
}

/** How far back all of a box shows from where the camera looks: every corner of it, whatever its shape. */
export function awayFrom(camera: PerspectiveCamera, { min, max }: Box3): number {
  const middle = min.clone().add(max).multiplyScalar(0.5);
  const up = Math.tan((camera.fov * Math.PI) / 360) * ROOM;
  const turn = camera.quaternion.clone().invert();
  const corners = [min.x, max.x].flatMap((x) =>
    [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z).sub(middle).applyQuaternion(turn))),
  );
  return Math.max(...corners.map(({ x, y, z }) => z + Math.max(Math.abs(y), Math.abs(x) / camera.aspect) / up)) || 1;
}

/** It sees from close by a box to well behind it, the same from every side, so a view is always drawn as it was. */
export function focus(camera: PerspectiveCamera, box: Box3): void {
  const size = radiusOf(box);
  camera.near = size / 60;
  camera.far = size * 140;
  camera.updateProjectionMatrix();
}

const radiusOf = (box: Box3) => box.getBoundingSphere(new Sphere()).radius || 1;

export class Studio {
  readonly renderer: WebGLRenderer;
  readonly #canvas = new OffscreenCanvas(1, 1);
  readonly #scene = new Scene();
  readonly #sun = new DirectionalLight(undefined, 2.2);
  readonly #floor = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ opacity: 0.2 }));
  readonly #lines = new GridHelper(1, 20);
  #last: Promise<unknown> = Promise.resolve();

  constructor() {
    this.renderer = new WebGLRenderer({ canvas: this.#canvas, antialias: true, alpha: true });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    const room = new PMREMGenerator(this.renderer);
    this.#scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
    this.#scene.environmentIntensity = 0.55;
    room.dispose();
    this.#floor.rotation.x = -Math.PI / 2;
    this.#floor.receiveShadow = true;
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 6;
    Object.assign(this.#lines.material, { vertexColors: false, transparent: true, toneMapped: false, opacity: 0.35 });
    this.#scene.add(this.#sun, this.#sun.target, this.#floor, this.#lines);
  }

  /** Whether the browser took it back, as it does when others need it more. */
  get isLost(): boolean {
    return this.renderer.getContext().isContextLost();
  }

  /** Builds everything a model needs before it is drawn, or the page would stand still until that is done. */
  async prepare(model: Object3D, camera: PerspectiveCamera): Promise<void> {
    await Promise.all([
      this.renderer.compileAsync(model, camera, this.#scene),
      this.renderer.compileAsync(this.#scene, camera),
    ]);
  }

  draw({ model, bounds, camera, aspect, width, height, light, shadow, grid }: Shot): void {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    this.#place(bounds);
    this.#floor.visible = shadow;
    this.#lines.visible = grid !== undefined;
    if (grid !== undefined && 'color' in this.#lines.material && this.#lines.material.color instanceof Color)
      this.#lines.material.color.set(grid);
    this.renderer.toneMappingExposure = light;
    if (this.#canvas.width !== width || this.#canvas.height !== height) this.renderer.setSize(width, height, false);
    this.#scene.add(model);
    this.renderer.render(this.#scene, camera);
    this.#scene.remove(model);
  }

  /**
   * A picture of it, once those asked for before are taken. The page stands still when it takes one the graphics card is
   * still drawing, so one that can take long `waits` until it is done.
   */
  picture(shot: Shot, waits: boolean): Promise<ImageBitmap> {
    const picture = this.#last.then(async () => {
      this.draw(shot);
      if (waits) await this.finished();
      return this.#canvas.transferToImageBitmap();
    });
    this.#last = picture.catch(() => {});
    return picture;
  }

  save(quality: number): Promise<Blob> {
    return this.#canvas.convertToBlob({ type: 'image/webp', quality });
  }

  /** Until the graphics card is done with what it was given. */
  async finished(): Promise<void> {
    const gl = this.renderer.getContext();
    if (!(gl instanceof WebGL2RenderingContext)) return;
    const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!mark) return;
    gl.flush();
    const isDrawing = () => !gl.isContextLost() && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED;
    while (isDrawing())
      await new Promise((resolve) => {
        setTimeout(resolve, 4);
      });
    gl.deleteSync(mark);
  }

  /** A floor, light and shadow the size of the model. */
  #place(box: Box3): void {
    const middle = box.getCenter(new Vector3());
    const size = radiusOf(box);
    this.#floor.position.set(middle.x, box.min.y - size * 0.002, middle.z);
    this.#floor.scale.setScalar(size * 14);
    this.#lines.position.copy(this.#floor.position);
    this.#lines.scale.setScalar(size * 5);
    this.#sun.position.copy(middle).add(new Vector3(1.4, 2.4, 1.6).multiplyScalar(size));
    this.#sun.target.position.copy(middle);
    const { camera } = this.#sun.shadow;
    const wide = size * 1.6;
    Object.assign(camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: size * 0.1, far: size * 7 });
    camera.updateProjectionMatrix();
    this.#sun.shadow.normalBias = size * 0.01;
  }
}

let shared: Studio | undefined;
/** The one all models share, or a new one when the browser took that back. */
export function studio(): Studio {
  if (!shared || shared.isLost) shared = new Studio();
  return shared;
}
