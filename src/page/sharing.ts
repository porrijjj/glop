/**
 * How the code of extensions gets what `for-extensions.ts` promises them and what `for-pieces.ts` has besides, together with the one React of the page. A page can
 * only have one of each, so it has a file for each name, and says in itself which one that is.
 */
import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { HtmlTagDescriptor, Plugin } from 'vite';

const SHARES = 'shares:';
/** What the code of an extension imports, and what that is here. */
const FILES: Readonly<Record<string, string>> = {
  react: `${SHARES}react`,
  'react/jsx-runtime': `${SHARES}react/jsx-runtime`,
  'glopper/page': join(import.meta.dirname, 'for-extensions.ts').replaceAll('\\', '/'),
  'glopper/pieces': join(import.meta.dirname, 'for-pieces.ts').replaceAll('\\', '/'),
};
export const SHARED: readonly string[] = Object.keys(FILES);

const load = createRequire(import.meta.url);

/** React has no list of its own names that a browser could read, which an `import { useState }` there needs. */
const sharing = (name: string) => {
  const all: unknown = load(name);
  const names = typeof all === 'object' && all ? Object.keys(all) : [];
  return `import * as all from '${name}';\nexport const { ${names.join(', ')} } = all;\nexport default all;`;
};

/** Says it before any code is loaded. */
const saying = (addressOf: (file: string) => string): HtmlTagDescriptor[] => {
  const imports = Object.fromEntries(Object.entries(FILES).map(([name, file]) => [name, addressOf(file)]));
  return [
    { tag: 'script', attrs: { type: 'importmap' }, children: JSON.stringify({ imports }), injectTo: 'head-prepend' },
  ];
};

export const shares: Plugin = {
  name: 'shares',
  config: () => ({
    build: {
      rolldownOptions: {
        input: {
          index: join(import.meta.dirname, 'index.html'),
          ...Object.fromEntries(Object.entries(FILES).map(([name, file]) => [name.replaceAll('/', '-'), file])),
        },
        preserveEntrySignatures: 'exports-only',
      },
    },
  }),
  resolveId: (id) => (id.startsWith(SHARES) ? id : undefined),
  load: (id) => (id.startsWith(SHARES) ? sharing(id.slice(SHARES.length)) : undefined),
  transformIndexHtml: (_, { bundle }) => {
    const built = Object.values(bundle ?? {});
    return saying((file) => {
      if (!bundle) return file.startsWith(SHARES) ? `/@id/${file}` : `/@fs/${file}`;
      const chunk = built.find((one) => one.type === 'chunk' && one.facadeModuleId?.replaceAll('\\', '/') === file);
      if (!chunk) throw new Error(`The page has no file of its own for ${file}`);
      return `/${chunk.fileName}`;
    });
  },
};
