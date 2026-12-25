/** Reads a model, and knows what it is made of. */
import {
  Box3,
  LoadingManager,
  Texture,
  type AnimationClip,
  type Material,
  type Mesh,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { z } from 'zod';

/** A part of a model that its file names. It can be drawn in several pieces, one for each material. */
interface ModelObject {
  /** Its own name, with a number when another one has the same. */
  readonly name: string;
  /** The name in the file, or nothing. */
  readonly given: string;
  readonly pieces: readonly Object3D[];
  /** Every name a comment may know it by. */
  readonly called: ReadonlySet<string>;
}

export interface Model {
  readonly scene: Object3D;
  readonly bounds: Box3;
  readonly clips: readonly AnimationClip[];
  readonly objects: readonly ModelObject[];
  /** The material each piece has in the file, and which object of the file it belongs to. */
  readonly own: ReadonlyMap<Mesh, { readonly material: Material | Material[]; readonly part: number }>;
  readonly free: () => void;
}

export const isMesh = (one: Object3D): one is Mesh => 'isMesh' in one;
const isDrawn = (one: Object3D) => isMesh(one) || 'isLine' in one || 'isPoints' in one;

const UNNAMED = 'Unnamed object';
const named = z.object({ name: z.string().optional(), mesh: z.number().optional() });
const inside = z.object({
  nodes: z.array(named).default([]),
  meshes: z.array(named).default([]),
  extensionsUsed: z.array(z.string()).default([]),
});

/** What only some files are packed with is loaded with the first of those. */
async function unpacking(loader: GLTFLoader, renderer: WebGLRenderer, uses: ReadonlySet<string>): Promise<() => void> {
  const [ktx, draco, meshopt] = await Promise.all([
    uses.has('KHR_texture_basisu') ? import('three/addons/loaders/KTX2Loader.js') : undefined,
    uses.has('KHR_draco_mesh_compression') ? import('three/addons/loaders/DRACOLoader.js') : undefined,
    uses.has('EXT_meshopt_compression') || uses.has('KHR_meshopt_compression')
      ? import('three/addons/libs/meshopt_decoder.module.js')
      : undefined,
  ]);
  const textures = ktx && new ktx.KTX2Loader().detectSupport(renderer);
  const meshes = draco && new draco.DRACOLoader();
  if (textures) loader.setKTX2Loader(textures);
  if (meshes) loader.setDRACOLoader(meshes);
  if (meshopt) loader.setMeshoptDecoder(meshopt.MeshoptDecoder);
  return () => {
    textures?.dispose();
    meshes?.dispose();
  };
}

/** Which extensions a file uses. They stand in its first chunk. */
async function usedBy(content: Blob): Promise<ReadonlySet<string>> {
  const long = new DataView(await content.slice(0, 20).arrayBuffer()).getUint32(12, true);
  const says: unknown = JSON.parse(await content.slice(20, 20 + long).text());
  return new Set(inside.parse(says).extensionsUsed);
}

/** Only the page brings files, so whatever a model names that nobody lists is left out. */
const NOWHERE = 'data:,';

/** `beside` are the other files it needs, by the paths written in it. */
export async function read(content: Blob, beside: ReadonlyMap<string, Blob>, renderer: WebGLRenderer): Promise<Model> {
  const manager = new LoadingManager();
  const urls = new Map(Array.from(beside, ([name, one]) => [name, URL.createObjectURL(one)]));
  manager.setURLModifier((url) => (/^(?:blob|data):/u.test(url) ? url : (urls.get(url) ?? NOWHERE)));
  const loader = new GLTFLoader(manager);
  const done = await unpacking(loader, renderer, await usedBy(content));
  try {
    return await modelOf(await loader.parseAsync(await content.arrayBuffer(), ''));
  } finally {
    done();
    for (const url of urls.values()) URL.revokeObjectURL(url);
  }
}

async function modelOf(gltf: GLTF): Promise<Model> {
  const { scene, animations, parser } = gltf;
  const nodeOf = (one: Object3D | null) => (one ? parser.associations.get(one)?.nodes : undefined);
  const own = new Map<Mesh, { material: Material | Material[]; part: number }>();
  scene.traverse((one) => {
    if (!isMesh(one)) return;
    one.castShadow = one.receiveShadow = true;
    own.set(one, { material: one.material, part: nodeOf(one) ?? nodeOf(one.parent) ?? 0 });
  });
  return {
    scene,
    bounds: new Box3().setFromObject(scene),
    clips: animations,
    objects: await objectsOf(gltf),
    own,
    free: () => free(scene, own.values()),
  };
}

async function objectsOf({ scene, parser }: GLTF): Promise<ModelObject[]> {
  const { nodes, meshes } = inside.parse(parser.json);
  const from = new Map<unknown, number>();
  await Promise.all(
    nodes.map(async ({ mesh }, at) => {
      if (mesh !== undefined) from.set(await parser.getDependency('node', at), at);
    }),
  );
  const all = new Map<number | undefined, Object3D[]>();
  scene.traverse((one) => {
    if (!isDrawn(one)) return;
    const node = from.get(one) ?? from.get(one.parent);
    all.set(node, [...(all.get(node) ?? []), one]);
  });
  const taken = new Set<string>();
  const nameOf = (given: string) => {
    let name = given;
    for (let next = 2; taken.has(name); next++) name = `${given} ${next}`;
    taken.add(name);
    return name;
  };
  return [...all]
    .map(([at, pieces]) => {
      const node = at === undefined ? undefined : nodes[at];
      const given =
        [node?.name, node?.mesh === undefined ? '' : meshes[node.mesh]?.name]
          .map((one = '') => one.trim())
          .find(Boolean) ?? '';
      const name = nameOf(given || UNNAMED);
      const parent = pieces.length > 1 ? pieces[0]?.parent?.name : undefined;
      const called = new Set([name, ...pieces.map((one) => one.name), ...(parent === undefined ? [] : [parent])]);
      return { name, given, pieces, called };
    })
    .toSorted(
      (a, b) =>
        Number(a.given === '') - Number(b.given === '') || a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
}

/** Gives back all the memory it took, also that of the graphics card. */
function free(scene: Object3D, own: Iterable<{ material: Material | Material[] }>): void {
  scene.traverse((one) => {
    if ('geometry' in one && isDisposable(one.geometry)) one.geometry.dispose();
  });
  for (const { material } of own)
    for (const one of [material].flat()) {
      for (const value of Object.values(one)) if (isTexture(value)) freeTexture(value);
      one.dispose();
    }
}

interface Disposable {
  dispose: () => void;
}
const isDisposable = (one: unknown): one is Disposable => typeof one === 'object' && one !== null && 'dispose' in one;

const isTexture = (one: unknown): one is Texture => one instanceof Texture;
function freeTexture(one: Texture): void {
  one.dispose();
  const { data } = one.source;
  if (data instanceof ImageBitmap) data.close();
}
