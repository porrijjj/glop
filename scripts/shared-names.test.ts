/**
 * Shared sizes and colors are only those that several need, and no two styles have the same name. Look dev says which part
 * each piece is of.
 */
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { PARTS } from '#extensions/look-dev/page/order.ts';

const nameOf = (file: string) => file.replaceAll(/^.*\/|\.\w+$/gu, '');
const home = join(import.meta.dirname, '..');
/** Every file of the page and of the extensions, with what is in it. */
const all = globSync(['src/page/**/*.{ts,tsx,css}', 'extensions/*/page/**/*.{ts,tsx,css}'], { cwd: home }).map(
  (file) => [file.replaceAll('\\', '/'), readFileSync(join(home, file), 'utf8')] as const,
);
const SHARED = '/styles/names.css';
const users = all.filter(([file]) => !file.endsWith(SHARED) && !/\/look-dev\/|\/testing\/|\.test\./u.test(file));
const css = all.flatMap(([file, text]) => (file.endsWith(SHARED) ? [text] : [])).join('\n');
const names = [...css.matchAll(/^ {2}--([a-z][\w-]*):/gmu)].flatMap(([, name]) => name ?? []);

/** Whatever a file belongs to: the part a piece is of, and otherwise itself. A stylesheet has the name of its part. */
const ownerOf = (file: string) => [...PARTS].find(([, pieces]) => pieces.includes(nameOf(file)))?.[0] ?? nameOf(file);

/** What helps others belongs to whoever takes it in. */
const ownersOf = (file: string) =>
  /\/pieces\/[^/]+\.ts$/u.test(file)
    ? users.filter(([, text]) => text.includes(`/${nameOf(file)}.ts'`)).map(([user]) => ownerOf(user))
    : [ownerOf(file)];

/** The steps of a scale and the shades of a color are one. */
const setOf = (name: string) => name.replace(/-(?:\d|wash|fill)$/u, '');

/** In a stylesheet by its whole name, and in a class by what stands after the kind it is of, as `w-menu`. */
function isIn(text: string, name: string): boolean {
  const short = name.replace(/^(?:font-weight|transition-duration|z-index|[a-z]+)-/u, '');
  return new RegExp(`--${name}(?![\\w-])|[a-z]-${short}(?![\\w-])`, 'u').test(text);
}

/** What to do with each set of names that fewer than two use. */
const alone = () =>
  [...Map.groupBy(names, setOf)].flatMap(([set, own]) => {
    const files = users.filter(([, text]) => own.some((name) => isIn(text, name)));
    const [owner, another] = new Set(files.flatMap(([file]) => ownersOf(file)));
    if (another !== undefined) return [];
    return owner === undefined ? [`Nobody uses ${set}`] : [`${set} belongs in src/page/styles/${owner}.css`];
  });

/** Every `@utility`. Of two with the same name, one would change the look of whatever uses the other. */
const styles = all.flatMap(([, text]) => [...text.matchAll(/^@utility ([\w-]+)/gmu)].map(([, name]) => name));

test('what has a shared name is used by more than one', () => {
  expect(names).not.toEqual([]);
  expect(alone()).toEqual([]);
});

test('no two styles have the same name', () => {
  expect(styles).not.toEqual([]);
  expect(styles.filter((name, i) => styles.indexOf(name) !== i)).toEqual([]);
});
