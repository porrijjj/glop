import { z } from 'zod';
import { call, inProject, record, version } from './call.ts';
import { asset } from './shapes/asset.ts';
import { file } from './shapes/files.ts';
import { path } from './shapes/ids.ts';
import { names, row } from './shapes/records.ts';

export const show = call({
  kind: 'ask',
  help: 'Show all there is to know about a record',
  words: ['name'],
  takes: z.strictObject({ ...inProject, name: record }),
  gives: z.object({
    version,
    row,
    /** Its whole description, in Markdown. */
    about: z.string().exactOptional(),
    /** Where it is saved. Left out for what an extension brings. */
    path: path.exactOptional(),
    /** Its lists, such as Work and Activity, in order. `find` has what is in them. One with nothing in it isn't there. */
    sections: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        count: z.number(),
        /** What it names that the project doesn't have. */
        lost: z.array(z.string()).exactOptional(),
      }),
    ),
    problems: z.array(z.string()),
    files: z.array(file).exactOptional(),
    /** Only of an asset whose steps are known. */
    asset: asset.exactOptional(),
    names,
  }),
});
