/** A file at any path, which is always the same picture of the harbor at night. */
import { MARK } from './comments.ts';
import type { Output } from './server.ts';

const HARBOR = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400">
<rect width="600" height="400" fill="#22344d"/><circle cx="470" cy="90" r="34" fill="#f4e9c8"/>
<path d="M0 270h600v130H0z" fill="#16263a"/><path d="M150 270V150l30-40 30 40v120z" fill="#8a5a3c"/>
<path d="M165 160h30v30h-30z" fill="#ffd97a"/></svg>`;

export const pictureAt = (path: string): Output<'file'>['file'] => {
  const name = path.split('/').at(-1) ?? path;
  return {
    path,
    name,
    type: 'image',
    url: `data:image/svg+xml,${encodeURIComponent(HARBOR)}`,
    mark: MARK,
    preview: null,
    bytes: HARBOR.length,
    at: '2026-03-12T20:00:00.000Z',
    width: 600,
    height: 400,
    info: {
      facts: [
        { id: 'file', name: 'File name', kind: 'text', value: name },
        { id: 'size', name: 'Size', kind: 'bytes', value: HARBOR.length },
        { id: 'updated', name: 'Updated', kind: 'date-time', value: '2026-03-12T20:00:00.000Z' },
      ],
      sources: [],
      tools: [],
      unrecorded: ['sources', 'tools'],
    },
  };
};
