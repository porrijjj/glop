/** What a link is called, and where the cache keeps its address. */

/** The last part of its address, and a number like that of a pull request. */
export function nameOfLink(address: string): string {
  const { host, pathname, search } = new URL(address);
  const last = pathname.split('/').findLast((part) => part !== '') ?? host;
  if (/^\d+$/u.test(last)) return `#${last}`;
  try {
    return decodeURIComponent(last) + search;
  } catch {
    return last + search;
  }
}

/** The facts with the addresses behind the values of a property, in the same order. No property can have such an ID. */
export const addressesOf = (property: string): string => `${property}:address`;

/** What the cache keeps of a property with these addresses. */
export const linkFacts = (property: string, addresses: readonly string[]) => ({
  [property]: addresses.map(nameOfLink),
  [addressesOf(property)]: addresses,
});
