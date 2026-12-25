const ENTITY = /&(?:#\d+|#x[\da-f]+|[a-z][\da-z]*);/giu;

/** The sign that `&amp;` and the like stand for. One alone can't become anything but text. */
export const asWritten = (text: string) =>
  text.replaceAll(ENTITY, (one) => new DOMParser().parseFromString(one, 'text/html').body.textContent);
