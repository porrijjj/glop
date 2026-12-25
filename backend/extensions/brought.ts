/** Which types of files count, since two extensions can bring the same one. The first of them keeps it. */
import type { InstalledExtension } from '#backend/files/extension.ts';

type Type = InstalledExtension['fileTypes'][number];
interface LeftOut {
  readonly type: Type;
  /** The extension that has the same already, and what that is. */
  readonly by: InstalledExtension;
  readonly has: string;
}

/** In this order, what glop uses of each extension and what it leaves out. */
export function broughtBy(all: readonly InstalledExtension[]) {
  const taken = new Map<string, InstalledExtension>();
  return all.map((extension) => {
    const used: Type[] = [];
    const leftOut: LeftOut[] = [];
    for (const type of extension.fileTypes) {
      const names = [`the file type ${type.id}`, ...Object.keys(type.endings)];
      const has = names.find((one) => taken.has(one));
      const by = taken.get(has ?? '');
      if (by && has !== undefined) leftOut.push({ type, by, has });
      else {
        used.push(type);
        for (const one of names) taken.set(one, extension);
      }
    }
    return { extension, used, leftOut };
  });
}

/** One sentence for each. */
export const sayLeftOut = ({ type, by, has }: LeftOut): string =>
  `File type ${type.id} is not used because ${by.name} (${by.id}) already handles ${has}`;
