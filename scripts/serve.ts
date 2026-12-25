/**
 * Shows converted projects in the page while we work on it. The page changes as soon as its code does. It goes away once
 * `glop open` is there.
 *
 *     npm run serve -- PROJECT [PROJECT ...] [AREA.json ...]
 */
import { homedir } from 'node:os';
import { basename, resolve } from 'node:path';
import { createServer } from 'vite';
import { findFileTypes, OWN } from '#backend/extensions/file-types.ts';
import { Here } from '#backend/calls/here.ts';
import { serve } from '#ways/server.ts';
import { readArea } from './convert/old.ts';

const named = process.argv.slice(2).map((one) => resolve(one));
const areas = named.filter((one) => basename(one) === 'area.json');
const folders = named.filter((one) => !areas.includes(one));
const projects = folders.map((folder) => ({ id: basename(folder), folder }));
const glop = await serve(
  new Here(projects, { areas: areas.map(readArea), types: await findFileTypes(OWN) }, homedir()),
  {
    page: (request, response) => vite.middlewares(request, response),
  },
);
const vite = await createServer({
  configFile: resolve(import.meta.dirname, '../page/vite.config.ts'),
  server: { middlewareMode: true, ws: { server: glop.server } },
});
for (const { id } of projects) console.log(`${id}: ${glop.open(`/?project=${encodeURIComponent(id)}`)}`);
