/** Lets the page draw files while we work on it. What the extensions that come with glop have for that is then still no JavaScript. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import type { IconName } from '#calls/shapes/icons.ts';

const FOLDER = join(import.meta.dirname, '../../extensions');

/** The file at `/drawn/EXTENSION/MARK/PATH`. The mark is only there to load what changed, which Vite does by itself. */
const fileAt = (address: string) => {
  const [, extension, path] = /^\/drawn\/([^/]+)\/[^/]+\/([^?]+)/u.exec(address) ?? [];
  return extension !== undefined && path !== undefined && readdirSync(FOLDER).includes(extension)
    ? join(FOLDER, extension, path)
    : undefined;
};

interface Says {
  readonly file_types?: readonly { id: string; name: string; icon: IconName; page?: string; style?: string }[];
}

/** What they say of their types, as glop would tell the page. */
export const ownTypes = () =>
  readdirSync(FOLDER, { withFileTypes: true })
    .filter((one) => one.isDirectory())
    .flatMap(({ name: by }) => {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is one of ours, which a test reads too
      const { file_types: types = [] } = JSON.parse(readFileSync(join(FOLDER, by, 'extension.json'), 'utf8')) as Says;
      return types.map(({ id, name, icon, page, style }) => {
        const at = (file: string) => `/drawn/${by}/0/${file}`;
        if (page === undefined) return { id, name, icon };
        return {
          id,
          name,
          icon,
          drawn: Object.assign({ by, code: at(page) }, style !== undefined && { style: at(style) }),
        };
      });
    });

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
