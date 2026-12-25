/** Every size and color by its name, with what it is for, as the page's own stylesheet says it. */
import type { CSSProperties, ReactNode } from 'react';
import css from '#page/style.css?raw';
import { Icon } from '#page/pieces/icon.tsx';
import { Shown } from './topic.tsx';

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
  <i className="block bg-blue-fill" style={{ width, height, maxWidth: '100%' }} />
);
const Box = ({ style }: { style: CSSProperties }) => (
  <i className="block h-control-3 w-control-3 border border-line bg-raised" style={style} />
);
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
      <span className="flex">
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
        <span className="block" style={{ ['--icon-4' as string]: 'var(--shown)' }}>
          <Icon name="shapes" size={4} />
        </span>
      </span>
    ),
  ],
];

function One({ name, value, about }: Style) {
  const draw = samples.find(([start]) => name.startsWith(start))?.[1];
  return (
    <div className="named">
      <dt>{draw?.(`var(--${name})`)}</dt>
      <dd>
        <code className="font-mono text-2">{name}</code>
        {!/[(,]/u.test(value) && <span className="ml-2 text-2 text-soft">{value}</span>}
        {about !== '' && <p className="text-2 text-soft">{about}</p>}
      </dd>
    </div>
  );
}

export const Styles = () =>
  read().map(({ name, about, styles }) => (
    <Shown
      key={name}
      name={name}
      about={about.charAt(0).toUpperCase() + about.slice(1)}
      shown={
        <dl className="grid gap-3">
          {styles.map((style) => (
            <One key={style.name} {...style} />
          ))}
        </dl>
      }
    />
  ));
