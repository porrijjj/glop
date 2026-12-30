/** Nothing was taken in, because somebody has to read this file first. */
export class NotFetched extends Error {
  override name = 'NotFetched';
  readonly place: string;

  constructor(place: string) {
    super(`${place} has to be read first`);
    this.place = place;
  }
}
