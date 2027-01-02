/** What several formats of saved files have in common. */
import { z } from 'zod';
import { address, alone } from '#calls/shapes/address.ts';
import { program } from '#calls/shapes/program.ts';
import { otherFile, outsideFile } from '#backend/rules/files.ts';
import { isOwnList } from '#backend/rules/own-lists.ts';
import { PROJECT } from '#backend/rules/whole-ids.ts';
import { isHidden } from './below.ts';
import { ID } from './ids.ts';

export const text = z.string().regex(/\S/u, 'cannot be empty');
/** Windows can't have a file or folder with one of these names, whatever its ending. */
const RESERVED = String.raw`(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9¹²³])`;
const KEPT_BY_WINDOWS = 'reserved file name on Windows; choose a different name';
const asWord = (start: z.ZodString) =>
  start
    .regex(/^[a-z0-9][a-z0-9-]*$/u, 'use lowercase letters, digits, and hyphens')
    .regex(new RegExp(`^(?!${RESERVED}$)`, 'u'), KEPT_BY_WINDOWS);
export const word = asWord(z.string());
/**
 * The one of an extension. Glopper and a project stand in its place for what they bring themselves, and a tab names the list of an
 * extension by it.
 */
export const extensionId = word.refine(
  (id) => !['glopper', PROJECT].includes(id) && !isOwnList(id),
  'reserved by Glopper; choose another ID',
);
/** Where an extension names something that only it can have, so nobody has to say whose that is. */
export const ownWord = asWord(
  z.string().regex(/^[^/]*$/u, {
    error: 'use only the local ID (not EXTENSION/ID)',
    abort: true,
  }),
);
/** What an extension brings, named from outside, such as `flags/banner`. */
export const whole = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/u, 'use EXTENSION/ID, such as flags/banner');
/** One of Glopper or of the project, or one that an extension brings. */
export const anyWord = z
  .string()
  .regex(/^(?:[a-z0-9][a-z0-9-]*\/)?[a-z0-9][a-z0-9-]*$/u, 'use ID, or EXTENSION/ID if it comes from an extension');
/**
 * A validation as the event of a step names it: as the extension of its type does, or one of another extension or of the project,
 * such as `flags/colors` or `project.validations/colors`.
 */
export const validationNamed = z.union([
  anyWord,
  z.string().regex(/^project\.validations\/[a-z0-9][a-z0-9-]*$/u, 'use ID, EXTENSION/ID, or project.validations/ID'),
]);
/** The same for a tool of the project. */
export const toolOfProject = z.string().regex(/^project\.tools\/[a-z0-9][a-z0-9-]*$/u, 'use project.tools/ID');
export const id = z.string().regex(ID, 'not a valid ID');
export const version = z.string().regex(/^\d+\.\d+\.\d+$/u, 'use a version such as 1.2.0');
/** One of Glopper, which also has betas. */
export const ownVersion = z
  .string()
  .regex(/^\d+\.\d+\.\d+(?:-beta\.\d+)?$/u, 'use a version such as 1.2.0 or 1.2.0-beta.3');
/** The real moment of an event whose name had to say a later one, because a clock was wrong before it. */
export const moment = z.iso.datetime({ precision: 3, error: 'use a time such as 2026-01-02T03:04:05.678Z' });
export const hash = z.string().regex(/^[0-9a-f]{64}$/u, 'not a valid SHA-256 fingerprint');
/** Windows also finds a folder such as .git with dots or spaces after its name. `inside.ts` knows it by its short name too. */
const without = (folder: string) => new RegExp(String.raw`^(?![\s\S]*(?:^|/)\.${folder}[ .]*(?:/|$))`, 'iu');
/**
 * A file that people can list or copy. Git keeps passwords in its own folder, and Glopper in its own what it can make
 * again.
 */
export const reachable = z
  .string()
  .regex(without('git'), 'cannot reference files inside .git')
  .regex(without('glopper'), 'cannot reference files inside .glopper');
export const path = reachable
  .regex(/^(?!\/)(?![\s\S]*(?:^|\/)\.\.(?:\/|$))[^\\:\p{Cc}]+$/u, 'use a relative path with / inside the folder')
  .regex(/^(?!\.?\/)(?!.*\/\.?(?:\/|$))(?!\.$)/su, 'write this path without . or empty folder names')
  .regex(new RegExp(`^(?!(?:.*/)?${RESERVED} *(?:[./]|$))`, 'isu'), KEPT_BY_WINDOWS)
  .regex(/^(?!.*[<>"|?*])(?!.*[ .](?:\/|$))/su, 'invalid file name on Windows; choose another');
const whyWrong = (one: z.ZodType, value: string) => one.safeParse(value).error?.issues[0]?.message;
/**
 * Why no record can name a file like this. It can also be one in a folder outside of the project, where nobody names what is
 * hidden, such as a key: anybody can have written that.
 */
export function whyUnlisted(name: string): string | undefined {
  const { folder, path: inside } = outsideFile(name) ?? {};
  if (folder === undefined || inside === undefined) return whyWrong(path, name);
  const named = `${folder}/${inside}`;
  return isHidden(named) ? 'hidden files outside the project cannot be listed' : whyWrong(path, named);
}
const saidBy = (why: (value: string) => string | undefined, more = {}) =>
  z.string().check(({ value, issues }) => {
    const message = why(value);
    if (message !== undefined) issues.push({ code: 'custom', input: value, message, ...more });
  });
/** A file that a record lists, in the project or outside. */
export const place = saidBy(whyUnlisted);
/** A file of the record, or one of other work that it uses, with the ID of that work in front. */
const anyPath = saidBy((value) => whyUnlisted(otherFile(value)?.path ?? value), alone);
/** A file or a link that something is about. What it says about that still counts when nobody can tell where it is. */
export const about = saidBy((value) => (value.includes('://') ? whyWrong(address, value) : whyUnlisted(value)), alone);
export const step = z.string().regex(/^[a-z0-9][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)?$/u, 'use STAGE or PART.STAGE');
/** The same with the ID of other work in front, whose files a step uses. */
export const anyStep = z
  .string()
  .regex(
    /^(?:[^/]+\/)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)?$/u,
    'use STAGE or PART.STAGE, or ID/STAGE for a step of other work',
  )
  .refine((one) => !one.includes('/') || ID.test(one.split('/')[0] ?? ''), 'not a valid ID');
export const anything = z.record(z.string(), z.json());
const isOnce = (all: readonly unknown[]) => new Set(all.map((one) => JSON.stringify(one))).size === all.length;
/** A list that has nothing twice. */
export const once = <Of extends z.ZodType>(one: Of) => z.array(one).refine(isOnce, 'contains duplicate values');
/** The same with at least one in it. */
export const some = <Of extends z.ZodType>(one: Of) => z.array(one).min(1).refine(isOnce, 'contains duplicate values');
const value = z.union([z.string(), z.number()]);
const values = z.record(word, value);
export const valueOfRecord = z.union([value, z.array(value).min(1)]).nullable();
/** What a record said for a property at some moment. */
export const valueThen = z.union([value, z.array(value).min(1).readonly()]).nullable();
/**
 * A record can also have properties that extensions bring, each with its extension in front. Some can have several values.
 * One without a value says `null`, so its line is there already when somebody gives it one. Two people who each add the
 * first line for another property still change the same place in the file, and Git asks them which comes first.
 */
export const valuesOfRecord = z.record(anyWord, valueOfRecord);

/** A user by their ID, or the plain name of anyone who isn't on the team. */
const named = <Shape extends z.ZodRawShape>(shape: Shape) =>
  z.union(
    [
      z.strictObject({ user: id, ...shape }),
      z.strictObject({
        name: text.refine((name) => !ID.test(name), 'use the user field for IDs instead of name'),
        ...shape,
      }),
    ],
    {
      error: 'provide either a user ID or a name',
    },
  );
export const somebody = named({});
/** Who did something, with what else is known about it. */
export const who = named({ info: z.record(word, text).exactOptional() });

const origin = z
  .strictObject({
    name: text.exactOptional(),
    link: address.exactOptional(),
    path: anyPath.exactOptional(),
    author: text.exactOptional(),
    version: text.exactOptional(),
    changed: z.boolean().exactOptional(),
    via: address.exactOptional(),
    note: text.exactOptional(),
    license: z
      .strictObject({
        name: text,
        link: address.exactOptional(),
        copy: path.exactOptional(),
        credit: text.exactOptional(),
      })
      .exactOptional(),
  })
  .refine((one) => (one.path === undefined ? one.name !== undefined : one.link === undefined), {
    error: 'provide either path or name (link can only be used with name)',
    ...alone,
  });

const said = {
  name: text.exactOptional(),
  note: text.exactOptional(),
  sources: z.union([z.literal('none'), z.array(origin).min(1).readonly()]).exactOptional(),
  tools: z.array(origin).min(1).readonly().exactOptional(),
  properties: values.exactOptional(),
};
export const link = z.strictObject({ link: address, ...said });
/** One that somebody can start has the program that opens it. */
const placed = { path: place, program: program.exactOptional(), ...said };
export const file = z.strictObject(placed);
/** A file as it was at that moment. */
export const kept = z.strictObject({ ...placed, sha256: hash });
const needed = <One extends z.ZodType>(one: One) => z.array(one).min(1).readonly().exactOptional();
const whyUnstartable = (at: string) => {
  if (outsideFile(at)) return whyUnlisted(at);
  return at.startsWith('/') ? whyWrong(path, at.slice(1)) : 'start this path with /';
};
/** One of a comment that a program opens. It stays where it is, so its path is from the folder of the project, which the `/` says, or that of one outside. */
const startable = z.strictObject({ path: saidBy(whyUnstartable, alone), program });
/** Those that a comment shows, each with others that came along because it needs them, or with the program that opens it. */
export const shownFile = z.union([
  startable,
  z.strictObject({ path, ...said, needed: needed(z.strictObject({ path })) }),
]);
export const shownKept = z.strictObject({
  path,
  sha256: hash,
  ...said,
  needed: needed(z.strictObject({ path, sha256: hash })),
});
export const evidence = z.strictObject({ path, sha256: hash, against: anyPath.exactOptional(), ...said });
