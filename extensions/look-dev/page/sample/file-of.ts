/** Makes up what Glopper would say about a file. */
import { file } from '#page/for-pieces.ts';

type Given = { path: string; type: string | null; info?: object } & Record<string, unknown>;

const MADE_WITH = { tools: [{ name: 'Drawing program', version: '4.2' }], sources: [] };

/** It is all there, and what nobody said of it is empty. Nobody ever draws a small picture for it that would then be kept. */
export const fileOf = ({ path, type, info, ...known }: Given) =>
  file.parse({
    name: path.replace(/^.*\//u, ''),
    path,
    type,
    preview: null,
    needs: {},
    ...(!path.includes('://') && { mark: 'a'.repeat(64) }),
    ...known,
    info: {
      facts: [
        {
          id: 'type',
          name: 'File type',
          kind: 'file-type',
          value: type ?? 'Other file',
          icon: 'file-type',
          color: 'pink',
        },
        ...(typeof known['bytes'] === 'number'
          ? [{ id: 'size', name: 'Size', kind: 'bytes', value: known['bytes'] }]
          : []),
      ],
      ...MADE_WITH,
      ...info,
    },
  });
