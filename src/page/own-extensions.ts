/**
 * Lets the page draw files while we work on it. What the extensions that come with Glopper have for that is then still
 * no JavaScript.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

const FOLDER = join(import.meta.dirname, '../../extensions');

/** The file at `/drawn/EXTENSION/MARK/PATH`. The mark is only there to load what changed, which Vite does by itself. */
const fileAt = (address: string) => {
  const [, extension, path] = /^\/drawn\/([^/]+)\/[^/]+\/([^?]+)/u.exec(address) ?? [];
  return extension !== undefined && path !== undefined && readdirSync(FOLDER).includes(extension)
    ? join(FOLDER, extension, path)
    : undefined;
};

export const ownExtensions: Plugin = {
  name: 'own-extensions',
  apply: 'serve',
  resolveId: fileAt,
  configureServer({ middlewares }) {
    // Vite makes code of a style, but the page takes in these itself
    middlewares.use(({ url = '' }, response, next) => {
      const file = url.split('?')[0]?.endsWith('.css') === true ? fileAt(url) : undefined;
      if (file === undefined) next();
      else response.setHeader('content-type', 'text/css').end(readFileSync(file));
    });
  },
};
