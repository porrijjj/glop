/** What a file is called, by its path. One in a folder outside of the project can stand right after its colon, as in `Art:oak.png`. */
export const nameFrom = (path: string): string =>
  path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf(':')) + 1);
