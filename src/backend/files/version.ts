/** Which Glopper this is. */
import own from '#package.json' with { type: 'json' };

/** What comes before a release says so, as in `0.2.0-beta.1`, and is older than that. */
const orRelease = (version: string) => (version.includes('-') ? version : `${version}-release`);

export const isOlder = (one: string, other: string) =>
  orRelease(one).localeCompare(orRelease(other), 'en', { numeric: true }) < 0;

export const VERSION = own.version;
/** The release that it is, or that it comes before. Whatever needs that one works with it already. */
export const [RELEASE = ''] = VERSION.split('-');
export const isNewerThan = (other: string): boolean => isOlder(other, VERSION);
