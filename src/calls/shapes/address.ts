/** The address of something on a website, for whoever names one and for the files it is saved in. */
import { z } from 'zod';

/** `URL` would also take one that is only almost right, and make another one of it. */
const FORM = /^https?:\/\/[^\s/?#\\]+(?:[/?#][^\s\\]*)?$/iu;

/** Somebody's name before the website, mostly with a password, which would be there for everyone who has the project. */
const NAMED = /^[^/?#]*:\/\/[^/?#]*@/u;
/** The same with a sign in the password that ends an address before it is over. */
const LIKE_NAMED = /^[^/?#]*:\/\/[^/?#:]*:[^@]*@/u;

const isWhole = (text: string) => FORM.test(text) && URL.canParse(text);
const isAddress = (text: string) => isWhole(text) && !NAMED.test(text);

/** Why this is no address. Never says a password again. */
function why({ input }: { readonly input?: unknown }): string {
  const text = String(input);
  return NAMED.test(text) || (!isWhole(text) && LIKE_NAMED.test(text))
    ? 'URL must not include a username or password. Remove them from the URL'
    : `${text} is not a valid web URL`;
}

/** Marks a rule about one value alone. A saved file is used without such a value, while one between fields only gets a line. */
export const ALONE = 'alone';
export const alone = { params: { [ALONE]: true } };

export const address = z.string().refine(isAddress, { error: why, ...alone });
/** That of a pull request, which ends in its number. One that is no address at all is told only that. */
export const pullRequest = address.refine((text) => !isAddress(text) || /\/\d+$/u.test(text), {
  error: 'use a valid pull request URL',
  ...alone,
});

/** The same for a text that can also be the path of a file, which never has this sign. */
export const orPath = <Text extends z.ZodType<string, string>>(path: Text) =>
  path.refine((text) => !text.includes('://') || isAddress(text), { error: why });
