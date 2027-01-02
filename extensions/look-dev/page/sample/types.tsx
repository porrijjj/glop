/** A file of each type that Glopper brings, in each way that one can stand somewhere. */
import type { ComponentProps, ReactNode } from 'react';
import type { File } from '#page/for-pieces.ts';
import type { Examples } from '#extensions/look-dev/page/part.tsx';
import { FILES } from './files.ts';
import { InPlace, Open, type OpenProps, Within } from './viewing.tsx';

type All = ComponentProps<typeof Examples>['of'];

const small = (file: File, moves = ''): All => [
  { name: `On a card${moves}`, shows: <InPlace file={file} place="card" /> },
  { name: `On a file shelf${moves}`, shows: <InPlace file={file} place="tile" /> },
  { name: `In a row${moves}`, shows: <InPlace file={file} place="row" /> },
];
const wide = (name: string, shows: ReactNode) => ({ name, size: 'wide', shows }) as const;
const inText = (file: File) => wide('In a text', <Within file={file} />);
const inFull = (open: OpenProps) => wide('In full view', <Open {...open} />);
/** One that moves is another thing in each place. */
const moving = (file: File): All => [
  ...small(file, ', animated'),
  wide('In full view, animated', <Open file={file} />),
];
const plain = (file: File): All => [...small(file), inFull({ file })];

const SAMPLES: Readonly<Record<string, All>> = {
  image: [...small(FILES.boat), inText(FILES.boat), inFull({ file: FILES.boat }), ...moving(FILES.flap)],
  model: [
    ...small(FILES.model),
    inText(FILES.model),
    inFull({
      file: FILES.model,
      side: 'comments',
      comments: [
        { who: 'theo', text: 'The glass should bulge less here.', spot: { position: [0.1, 0.25, 0.134] } },
        { who: 'iris', text: 'More dents along this edge.', spot: { position: [0.18, 0.09, 0.05] } },
      ],
    }),
    ...moving(FILES.handle),
    wide('Display options', <Open file={FILES.model} side="options" />),
    wide(
      'Comparison of two models',
      <Open file={FILES.model} other={{ own: 'Whole', name: 'Handle', file: FILES.handle, way: 'beside' }} />,
    ),
  ],
  sound: [
    ...small(FILES.footstep),
    inText(FILES.footstep),
    inFull({
      file: FILES.footstep,
      side: 'comments',
      comments: [{ who: 'iris', text: 'The board creaks too long.', spot: { time: 0.1, until: 0.18 } }],
    }),
  ],
  video: [
    ...small(FILES.turn),
    inText(FILES.turn),
    inFull({
      file: FILES.turn,
      side: 'comments',
      comments: [
        {
          who: 'iris',
          text: 'The stripe is brighter than on the drawing.',
          spot: { time: 1, box: [0.46, 0.38, 0.17, 0.16] },
        },
      ],
    }),
  ],
  markdown: plain(FILES.notes),
  text: plain(FILES.sizes),
  code: plain(FILES.stackPy),
  html: plain(FILES.harbor),
  json: plain(FILES.stackJson),
  table: plain(FILES.planks),
};

/** Nothing for a type that an extension of the open project brings. */
export const samplesOf = (type: string): All | undefined => SAMPLES[type];
