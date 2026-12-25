/** What somebody asked for can't be done. It says why, in words for them. */
export class Refused extends Error {
  override name = 'Refused';
}
