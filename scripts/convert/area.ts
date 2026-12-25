/** Converts the file of an area. Only its number goes, and an icon comes, so everything else stays as somebody wrote it. */
import { existsSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { areaIn, type InstalledArea, type SavedArea } from '#backend/files/area.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { json, jsonIf, parsed, textOf, Wrong } from './old-files.ts';

const NUMBER = /"format"\s*:\s*3(?=\s*[,}])/u;
/** What every area had that arranged no page of its own. */
const USUAL = 'shapes';

/** The icon of its page until now. */
function iconOf(file: string): string {
  const said = json(file) as { readonly id?: unknown } | null | undefined;
  const layout = jsonIf(join(dirname(file), 'dashboard/layout.json')) as Formats['layout'] | undefined;
  const own = (layout?.pages ?? []).filter((page) => typeof page !== 'string');
  return (own.find((page) => page.id === said?.id) ?? own[0])?.icon ?? USUAL;
}

/** What it says in its new form. One that has it already stays as it is, and so does whatever is no area at all. */
export function converted(text: string, icon: string): string {
  const said = parsed(text);
  if (typeof said !== 'object' || said === null || !('format' in said) || said.format !== 3) return text;
  const { format: _, ...rest } = said;
  const now = text.replace(NUMBER, `"icon": ${JSON.stringify(icon)}`);
  if (!isDeepStrictEqual(parsed(now), { icon, ...rest }))
    throw new Wrong('An area names something else that is called format first, so put its own number at the top');
  return now;
}

/** An area in either form, with its text in the new one. */
function read(file: string): InstalledArea & { readonly text: string } {
  if (!existsSync(file) || basename(file) !== 'area.json') throw new Wrong(`${file} is not the area.json of an area`);
  const text = converted(textOf(file), iconOf(file));
  return { ...areaIn(text, `${basename(dirname(resolve(file)))}/area.json`), text };
}

export function areaAt(file: string): InstalledArea {
  const { text: _, ...area } = read(file);
  return area;
}

/** One with nothing to correct. */
function rightAt(file: string): { readonly area: SavedArea; readonly text: string } {
  const { area, problems, text } = read(file);
  if (!area || problems.length > 0) throw new Wrong(`${file}: ${problems.join('\n')}`);
  return { area, text };
}
export const rightArea = (file: string): SavedArea => rightAt(file).area;

/** Writes the new form in the place of the old one, which only Git still has then. */
export function convertArea(file: string): void {
  writeFileSync(file, rightAt(file).text);
}
