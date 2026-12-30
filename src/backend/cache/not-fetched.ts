/** Nothing was taken in, because somebody has to read these files first. */
export class NotFetched extends Error {
  override name = 'NotFetched';
  readonly places: readonly string[];

  constructor(places: readonly string[]) {
    super(`${places.join(' and ')} have to be read first`);
    this.places = places;
  }
}
