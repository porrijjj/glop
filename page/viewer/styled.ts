/** Takes in how an extension says that its files look. */
import type { Load } from '#page/pieces/file-type.ts';

/** One for each extension, since a type of it can come twice, and a newer one takes the place of the one before. */
const sheets = new Map<string, { readonly at: string; readonly sheet: CSSStyleSheet }>();

/**
 * Its rules only reach what it draws itself, and not the files of others in there. Whatever the page says about their place
 * counts more, so a picture fits its card whoever draws it.
 */
const within = (extension: string, rules: string) =>
  `@layer extensions { @scope ([data-drawn-by="${CSS.escape(extension)}"]) to (:scope [data-drawn-by]) { ${rules} } }`;

export async function styled(extension: string, at: string, load: Load): Promise<void> {
  if (sheets.get(extension)?.at === at) return;
  const rules = await (await load(at, { signal: new AbortController().signal })).text();
  const sheet = sheets.get(extension)?.sheet ?? new CSSStyleSheet();
  sheet.replaceSync(within(extension, rules));
  sheets.set(extension, { at, sheet });
  if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets.push(sheet);
}
