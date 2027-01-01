/** Finds a color of the page by its name, for what isn't a page. */

/** Its light and its dark one. */
export function colorIn(css: string, name: string): readonly [light: string, dark: string] {
  const [, light, dark] = new RegExp(`--color-${name}: light-dark\\((.+?), (.+?)\\)`, 'u').exec(css) ?? [];
  if (light === undefined || dark === undefined) throw new Error(`names.css has no color named ${name}`);
  return [light, dark];
}

/** Those of the small window that says that Glopper is updating, in the order in which it takes them. */
export const OF_SMALL_WINDOW = ['raised', 'line', 'ink', 'soft'];
