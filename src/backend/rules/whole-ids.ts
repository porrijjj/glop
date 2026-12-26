/** The IDs of what an extension brings, as everything outside that extension writes them, such as `flags/banner`. */

export const isWhole = (id: string): boolean => id.includes('/');
export const wholeId = (extension: string, id: string): string => `${extension}/${id}`;

/** The ID of its extension. */
export const extensionOf = (whole: string): string => whole.slice(0, Math.max(whole.indexOf('/'), 0));

/** What its extension calls it. */
export const ownId = (whole: string): string => whole.slice(whole.indexOf('/') + 1);
