/** Ways to show a model without touching its own materials. */
import {
  DataTexture,
  DataUtils,
  DoubleSide,
  HalfFloatType,
  LinearFilter,
  MeshBasicMaterial,
  MeshMatcapMaterial,
  MeshStandardMaterial,
  RGBAFormat,
  Vector3,
  type Material,
  type MeshBasicMaterialParameters,
} from 'three';
import type { Model } from './read.ts';

/** A color by its name in the stylesheet of the page. */
export const colorOf = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();

const flat = (color: string, more?: MeshBasicMaterialParameters) =>
  new MeshBasicMaterial({ color: colorOf(color), side: DoubleSide, toneMapped: false, ...more });

const from = (x: number, y: number, z: number) => new Vector3(x, y, z).normalize();
/** A satin finish lit from the camera, so highlights cross the surface as you turn it. */
function satin(): Material {
  const size = 256;
  const pixels = new Uint16Array(size * size * 4);
  const lit = new Vector3();
  const [key, soft, edge] = [from(-0.65, 0.82, 0.5), from(-0.34, 0.43, 1), from(0.86, 0.18, 0.46)] as const;
  for (let at = 0; at < size * size; at++) {
    const x = (((at % size) + 0.5) * 2) / size - 1;
    const y = ((Math.floor(at / size) + 0.5) * 2) / size - 1;
    lit.set(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))).normalize();
    const base = 0.09 + 0.06 * lit.z + 0.25 * Math.max(0, lit.dot(key)) + 0.085 * Math.max(0, -y);
    const shine = 0.68 * Math.max(0, lit.dot(soft)) ** 26;
    const rim = 0.38 * Math.max(0, lit.dot(edge)) ** 19;
    const color = [0.9 * base + shine + 0.74 * rim, base + shine + 0.88 * rim, 1.12 * base + shine + rim, 1];
    pixels.set(
      color.map((one) => DataUtils.toHalfFloat(one)),
      at * 4,
    );
  }
  const matcap = new DataTexture(pixels, size, size, RGBAFormat, HalfFloatType);
  matcap.magFilter = matcap.minFilter = LinearFilter;
  matcap.needsUpdate = true;
  return new MeshMatcapMaterial({ matcap, side: DoubleSide });
}

/** One material for all of a model, or some that its objects take in turn. "Materials" are its own. */
const makes = {
  Clay: () => [new MeshStandardMaterial({ color: colorOf('clay'), roughness: 0.82, side: DoubleSide })],
  Materials: () => [],
  MatCap: () => [satin()],
  'Object colors': () => [1, 2, 3, 4, 5, 6, 7, 8].map((one) => flat(`object-${one}`)),
  Silhouette: () => [flat('outline')],
  Wireframe: () => [flat('outline', { wireframe: true })],
} satisfies Record<string, () => Material[]>;
export type Surface = keyof typeof makes;
const isSurface = (name: string): name is Surface => name in makes;
export const surfaces = Object.keys(makes).filter((name) => isSurface(name));

const made = new Map<Surface, readonly Material[]>();
const flattened = new WeakMap<Material, Material>();

/** One whose file has no normals is flat, as glTF says. The file's own materials come that way already. */
function flatOf(material: Material): Material {
  if (!('flatShading' in material)) return material;
  const known = flattened.get(material) ?? Object.assign(material.clone(), { flatShading: true });
  flattened.set(material, known);
  return known;
}

export function dress({ own }: Model, surface: Surface): void {
  const all = made.get(surface) ?? makes[surface]();
  made.set(surface, all);
  for (const [piece, { material, part }] of own) {
    const one = all[part % all.length];
    piece.material = one ? (piece.geometry.hasAttribute('normal') ? one : flatOf(one)) : material;
  }
}
