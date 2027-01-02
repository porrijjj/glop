/** Runs the `backend` of a file type or a link type, once somebody needs it. A project without such a file never pays for it. */
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import type { Code } from '#backend/files/file-type.ts';
import { linkCodeIn } from '#backend/files/link-type.ts';
import { toLog } from '#backend/files/stumbled.ts';
import { typeCodeIn } from '#backend/files/type-code.ts';

const load = createRequire(import.meta.url);

/** `codeIn` takes what such a file gives, or refuses it. */
function loading<Does>(codeIn: (given: unknown) => Does) {
  /** By its file. */
  const known = new Map<string, { readonly version: string; readonly code: Code<Does> }>();

  function used(file: string, read: () => unknown): Code<Does> {
    try {
      return codeIn(read());
    } catch (error) {
      toLog(file, error);
      const [why = ''] = (error instanceof Error ? error.message : String(error)).split('\nRequire stack:');
      return { broken: why };
    }
  }

  /** Node never loads a file again, unless it has another address. That works only while somebody waits, which nobody can here. */
  async function again(file: string, version: string): Promise<void> {
    const address = `${pathToFileURL(file).href}?${encodeURIComponent(version)}`;
    const [found] = await Promise.allSettled([import(/* @vite-ignore */ address)]);
    const read = (): unknown => {
      if (found.status === 'rejected') throw found.reason;
      return found.value;
    };
    if (known.get(file)?.version === version) known.set(file, { version, code: used(file, read) });
  }

  /** What the file does in this version. One that changed since Glopper began is coming until it is loaded again. */
  return (file: string, version: string): Code<Does> => {
    const before = known.get(file);
    if (before?.version === version) return before.code;
    const code = before ? 'coming' : used(file, () => load(file));
    known.set(file, { version, code });
    if (before) void again(file, version);
    return code;
  };
}

export const codeOf = loading(typeCodeIn);
export const linkCodeOf = loading(linkCodeIn);
