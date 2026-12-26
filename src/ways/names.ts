/** The names in an address after its first one, such as the project and the path of a file. None when it can't be read. */
export function namesIn({ pathname }: URL): string[] {
  try {
    return pathname.split('/').slice(2).map(decodeURIComponent);
  } catch {
    return [];
  }
}
