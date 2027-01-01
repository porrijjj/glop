/** Every size and color that several components share, by its name and with what it is for, as the page's own stylesheet says it. */
import type { CSSProperties, ReactNode } from 'react';
import { Icon } from '#page/for-pieces.ts';
import css from '#page/styles/names.css?raw';
import { LookDev } from './look-dev.tsx';
import { Block, Box } from './part.tsx';
import { EmojiStyle, IconStyle } from './signs.tsx';

interface Style {
  name: string;
  value: string;
  about: string;
}
interface Group {
  name: string;
  about: string;
  styles: Style[];
}

/** A group starts with a comment of its own, and what a name is for stands after it. */
function read(): Group[] {
  const theme = css.slice(css.indexOf('@theme'), css.indexOf('\n}\n'));
  const groups: Group[] = [];
  const lines = /^ {2}(?:\/\* ([^:*]+): ([^*]+) \*\/|--([\w-]+):\s*([^;]+);(?: \/\* ([^*]+) \*\/)?)$/gmu;
  for (const [, group, meant, name, value, about = ''] of theme.matchAll(lines)) {
    if (group !== undefined && meant !== undefined) groups.push({ name: group, about: meant, styles: [] });
    else if (name !== undefined && value !== undefined) groups.at(-1)?.styles.push({ name, value, about });
  }
  return groups;
}

const LINE = 'Harbor lantern on the pier';
const Words = ({ style }: { style: CSSProperties }) => <span style={style}>{LINE}</span>;
const Line = ({ height }: { height: string }) => <i className="bar" style={{ height }} />;
const Sample = ({ style }: { style: CSSProperties }) => <i className="box" style={style} />;
const Swatch = ({ value, scheme }: { value: string; scheme: string }) => (
  <i className="swatch" style={{ colorScheme: scheme }}>
    <i style={{ background: value }} />
  </i>
);
/** All of them are an eighth as wide as they are, so any two can be compared. */
const Scaled = ({ width }: { width: string }) => <i className="bar scaled" style={{ width: `calc(${width} / 8)` }} />;
/** Two things that far apart. */
const Gap = ({ gap }: { gap: string }) => (
  <span className="gap" style={{ gap }}>
    <i className="box" />
    <i className="box" />
  </span>
);
/** Those with a higher number lie above the others. */
const Layer = ({ value }: { value: string }) => (
  <span className="layer">
    <i className="box" style={{ zIndex: 0 }} />
    <i className="box filled" style={{ zIndex: value }} />
  </span>
);

/** By how a name starts, and a longer start comes first. */
const samples: [start: string, draw: (value: string) => ReactNode][] = [
  [
    'color-',
    (value) => (
      <span className="swatches">
        <Swatch value={value} scheme="light" />
        <Swatch value={value} scheme="dark" />
      </span>
    ),
  ],
  ['spacing-control', (height) => <Sample style={{ height }} />],
  ['spacing-row', (height) => <Sample style={{ height }} />],
  ['spacing-title', (height) => <Sample style={{ height }} />],
  ['spacing-hair', (height) => <Line height={height} />],
  ['spacing-thick', (height) => <Line height={height} />],
  ['spacing-strip', (height) => <Line height={height} />],
  ...['0', '1', '2', '3', '4', '5', '6'].map((step): [string, (gap: string) => ReactNode] => [
    `spacing-${step}`,
    (gap) => <Gap gap={gap} />,
  ]),
  [
    'spacing-icon-',
    (size) => (
      // The name of its own size is looked up inside, so it can't be the one that is changed here
      <span style={{ ['--shown' as string]: size }}>
        <span className="size" style={{ ['--spacing-icon-4' as string]: 'var(--shown)' }}>
          <Icon name="shapes" size={4} />
        </span>
      </span>
    ),
  ],
  ['spacing-', (width) => <Scaled width={width} />],
  ['radius-', (borderRadius) => <Sample style={{ borderRadius }} />],
  ['shadow-', (boxShadow) => <Sample style={{ boxShadow }} />],
  ['text-', (fontSize) => <Words style={{ fontSize }} />],
  ['font-weight-', (fontWeight) => <Words style={{ fontWeight }} />],
  ['font-', (fontFamily) => <Words style={{ fontFamily }} />],
  ['tracking-', (letterSpacing) => <Words style={{ letterSpacing }} />],
  [
    'leading-',
    (lineHeight) => <span style={{ lineHeight, display: 'block' }}>{LINE}, with its glass and its flame</span>,
  ],
  ['z-index-', (value) => <Layer value={value} />],
  ['aspect-', (aspectRatio) => <Sample style={{ aspectRatio, height: 'auto', width: '100%' }} />],
  [
    'opacity-',
    (opacity) => (
      <span className="faded">
        <i className="box filled" style={{ opacity }} />
      </span>
    ),
  ],
  [
    'transition-duration-',
    (time) => (
      <span className="faded">
        <i className="box filled fading" style={{ animationDuration: `calc(${time} * 12)` }} />
      </span>
    ),
  ],
];

/** What is worked out from other names says nothing to anybody. */
const isPlain = (value: string) => !/[(,]/u.test(value);

function One({ name, value, about }: Style) {
  const draw = samples.find(([start]) => name.startsWith(start))?.[1];
  return (
    <div className="style">
      <dt>{draw?.(`var(--${name})`)}</dt>
      <dd>
        <code>{name}</code>
        {isPlain(value) && <span>{value}</span>}
        {about !== '' && <p>{about}</p>}
      </dd>
    </div>
  );
}

/** Which groups of the stylesheet stand together. */
const TOPICS = [
  {
    id: 'color',
    name: 'Color',
    about:
      'Semantic color tokens with light and dark values. Use colors for their assigned meaning rather than decoration.',
    groups: [
      'Surfaces and borders',
      'Text and icons',
      'Interactive',
      'Semantic colors',
      'Pills and users',
      'Media overlays',
    ],
  },
  {
    id: 'text',
    name: 'Text',
    about: 'A small scale of font sizes and weights to establish clear visual hierarchy.',
    groups: ['Typography'],
  },
  {
    id: 'spacing',
    name: 'Spacing and sizing',
    about:
      'Fixed spacing and control size tokens so layouts align consistently. Pick the nearest token rather than custom pixel values.',
    groups: ['Spacing', 'Control heights', 'Icons', 'Layout and sizing'],
  },
  {
    id: 'elevation',
    name: 'Elevation and borders',
    about: 'Use borders to separate adjacent surfaces and shadows for floating layers above the page.',
    groups: ['Border radius', 'Borders and dividers', 'Shadows', 'Layers and limits'],
  },
  {
    id: 'motion',
    name: 'Motion',
    about: 'Brief transitions used sparingly when elements open, close, or update.',
    groups: ['Timing'],
  },
];
const known = new Set(TOPICS.flatMap(({ groups }) => groups));

/** What only this page adds to what the stylesheet says about a group. */
const MORE: Readonly<Record<string, string>> = {
  'Layout and sizing': 'Bars are drawn at one-eighth scale for comparison.',
  'Layers and limits': 'Higher layer numbers appear above lower ones.',
};

const Groups = ({ of }: { of: readonly Group[] }) =>
  of.map(({ name, about, styles }) => (
    <Block
      key={name}
      name={name}
      about={[`${about.charAt(0).toUpperCase()}${about.slice(1)}`, MORE[name]].filter(Boolean).join(' ')}
    >
      <dl className="styles">
        {styles.map((style) => (
          <One key={style.name} {...style} />
        ))}
      </dl>
    </Block>
  ));

const ALL = read();
const OTHERS = ALL.filter(({ name }) => !known.has(name));
const PARTS = [
  ...TOPICS.map(({ groups, ...topic }) => {
    const own = groups.flatMap((group) => ALL.find(({ name }) => name === group) ?? []);
    return Object.assign(topic, { shows: <Groups of={own} /> });
  }),
  {
    id: 'icons',
    name: 'Icons',
    about: 'One meaning for each icon. Extensions and projects use them by these names.',
    shows: <IconStyle />,
  },
  {
    id: 'emoji',
    name: 'Emoji',
    about: 'For reactions and user-written text. Never for buttons or labels, which use icons.',
    shows: <EmojiStyle />,
  },
  ...(OTHERS.length > 0
    ? [
        {
          id: 'others',
          name: 'Everything else',
          about: 'Named in the stylesheet, and not yet in a place here.',
          shows: <Groups of={OTHERS} />,
        },
      ]
    : []),
];

export default function Styles() {
  return (
    <LookDev label="Styles" groups={[{ parts: PARTS }]}>
      {PARTS.map(({ shows, ...part }) => (
        <Box key={part.id} {...part}>
          {shows}
        </Box>
      ))}
    </LookDev>
  );
}
