/** Every size and color by its name, with what it is for, as the page's own stylesheet says it. */
import type { CSSProperties, ReactNode } from 'react';
import css from '#page/style.css?raw';
import { Icon } from '#page/for-pieces.ts';
import { LookDev } from './look-dev.tsx';
import { Example, Topic } from './topic.tsx';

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

const Words = ({ style }: { style: CSSProperties }) => <span style={style}>Harbor lantern on the pier</span>;
const Bar = ({ width, height }: { width: string; height: string }) => (
  <i className="bar" style={{ width, height, maxWidth: '100%' }} />
);
const Box = ({ style }: { style: CSSProperties }) => <i className="box" style={style} />;
const Swatch = ({ value, scheme }: { value: string; scheme: string }) => (
  <i className="swatch" style={{ colorScheme: scheme }}>
    <i style={{ background: value }} />
  </i>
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
  ['spacing-control', (height) => <Box style={{ height }} />],
  ['spacing-row', (height) => <Box style={{ height }} />],
  ['spacing-title', (height) => <Box style={{ height }} />],
  ['spacing-hair', (height) => <Bar width="100%" height={height} />],
  ['spacing-thick', (height) => <Bar width="100%" height={height} />],
  ['spacing-strip', (height) => <Bar width="100%" height={height} />],
  ['spacing-', (width) => <Bar width={width} height="var(--icon-2)" />],
  ['radius-', (borderRadius) => <Box style={{ borderRadius }} />],
  ['shadow-', (boxShadow) => <Box style={{ boxShadow }} />],
  ['text-', (fontSize) => <Words style={{ fontSize }} />],
  ['font-weight-', (fontWeight) => <Words style={{ fontWeight }} />],
  ['font-', (fontFamily) => <Words style={{ fontFamily }} />],
  ['tracking-', (letterSpacing) => <Words style={{ letterSpacing }} />],
  ['leading-', (lineHeight) => <Words style={{ lineHeight, display: 'block' }} />],
  [
    'icon-',
    (size) => (
      // The name of its own size is looked up inside, so it can't be the one that is changed here
      <span style={{ ['--shown' as string]: size }}>
        <span className="size" style={{ ['--icon-4' as string]: 'var(--shown)' }}>
          <Icon name="shapes" size={4} />
        </span>
      </span>
    ),
  ],
];

function One({ name, value, about }: Style) {
  const draw = samples.find(([start]) => name.startsWith(start))?.[1];
  return (
    <div className="named style">
      <dt>{draw?.(`var(--${name})`)}</dt>
      <dd>
        <code>{name}</code>
        {!/[(,]/u.test(value) && <span>{value}</span>}
        {about !== '' && <p>{about}</p>}
      </dd>
    </div>
  );
}

/** Which groups of the stylesheet stand together. */
const TOPICS = [
  {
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
    name: 'Text',
    about: 'A small scale of font sizes and weights to establish clear visual hierarchy.',
    groups: ['Typography', 'Checklist markers'],
  },
  {
    name: 'Spacing and sizing',
    about:
      'Fixed spacing and control size tokens so layouts align consistently. Pick the nearest token rather than custom pixel values.',
    groups: ['Spacing', 'Control heights', 'Icons', 'Layout and sizing'],
  },
  {
    name: 'Elevation and borders',
    about: 'Use borders to separate adjacent surfaces and shadows for floating layers above the page.',
    groups: ['Border radius', 'Borders and dividers', 'Shadows', 'Layers and limits'],
  },
  {
    name: 'Motion',
    about: 'Brief transitions used sparingly when elements open, close, or update.',
    groups: ['Motion'],
  },
];
const known = new Set(TOPICS.flatMap(({ groups }) => groups));

const Groups = ({ of }: { of: readonly Group[] }) =>
  of.map(({ name, about, styles }) => (
    <Example key={name} name={name} about={about.charAt(0).toUpperCase() + about.slice(1)}>
      <dl className="stack">
        {styles.map((style) => (
          <One key={style.name} {...style} />
        ))}
      </dl>
    </Example>
  ));

export default function Styles() {
  const all = read();
  const others = all.filter(({ name }) => !known.has(name));
  return (
    <LookDev>
      {TOPICS.map(({ name, about, groups }) => (
        <Topic key={name} name={name} about={about}>
          <Groups of={groups.flatMap((group) => all.find((one) => one.name === group) ?? [])} />
        </Topic>
      ))}
      {others.length > 0 && (
        <Topic name="Everything else" about="Named in the stylesheet, and not yet in a place here.">
          <Groups of={others} />
        </Topic>
      )}
    </LookDev>
  );
}
