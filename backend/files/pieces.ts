/** What several formats of saved files have in common. */
import { z } from 'zod';
import { ID } from './ids.ts';

export const text = z.string().regex(/\S/u, 'this is empty, so write something');
/** Windows can't have a file or folder with one of these names, whatever its ending. */
const RESERVED = String.raw`(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9¹²³])`;
const KEPT_BY_WINDOWS = 'Windows keeps this name for itself, so use another';
const asWord = (start: z.ZodString) =>
  start
    .regex(/^[a-z0-9][a-z0-9-]*$/u, 'use lowercase letters, digits, and hyphens')
    .regex(new RegExp(`^(?!${RESERVED}$)`, 'u'), KEPT_BY_WINDOWS);
export const word = asWord(z.string());
/** Where an extension names something that only it can have, so nobody has to say whose that is. */
export const ownWord = asWord(
  z.string().regex(/^[^/]*$/u, {
    error: 'use only the ID, without EXTENSION/ before it, since an extension can only name its own here',
    abort: true,
  }),
);
/** What an extension brings, named from outside, such as `flags/banner`. */
export const whole = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/u, 'use EXTENSION/ID, such as flags/banner');
/** One of glop or of the project, or one that an extension brings. */
export const anyWord = z
  .string()
  .regex(/^(?:[a-z0-9][a-z0-9-]*\/)?[a-z0-9][a-z0-9-]*$/u, 'use ID, or EXTENSION/ID if it comes from an extension');
export const id = z.string().regex(ID, 'not an ID');
export const version = z.string().regex(/^\d+\.\d+\.\d+$/u, 'use a version such as 1.2.0');
/** The real moment of an event whose name had to say a later one, because a clock was wrong before it. */
export const moment = z.iso.datetime({ precision: 3, error: 'use a time such as 2026-01-02T03:04:05.678Z' });
export const hash = z.string().regex(/^[0-9a-f]{64}$/u, 'not a fingerprint');
/** Windows also finds a folder such as .git with dots or spaces after its name, or as GIT~1. */
const without = (folder: string) =>
  new RegExp(String.raw`^(?![\s\S]*(?:^|/)(?:\.${folder}|${folder}~\d+)[ .]*(?:/|$))`, 'iu');
/** A file that people can list or copy. Git keeps passwords in its own folder, and glop in its own what it can make again. */
export const reachable = z
  .string()
  .regex(without('git'), 'this belongs to Git, so nobody can list it')
  .regex(without('glop'), 'this belongs to glop, so nobody can list it');
export const path = reachable
  .regex(/^(?!\/)(?![\s\S]*(?:^|\/)\.\.(?:\/|$))[^\\:\p{Cc}]+$/u, 'use a path inside the folder, with /')
  .regex(/^(?!\.?\/)(?!.*\/\.?(?:\/|$))(?!\.$)/su, 'write this path without . or empty folder names')
  .regex(new RegExp(`^(?!(?:.*/)?${RESERVED} *(?:[./]|$))`, 'isu'), KEPT_BY_WINDOWS)
  .regex(/^(?!.*[<>"|?*])(?!.*[ .](?:\/|$))/su, 'Windows has no such name, so use another');
export const address = z
  .url('use an address of a website')
  .regex(/^https?:\/\/[^\s/?#\\@:]+(?::\d+)?(?:[/?#][^\s\\]*)?$/u, 'use an address of a website');
export const step = z.string().regex(/^[a-z0-9][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)?$/u, 'use STAGE or PART.STAGE');
export const anything = z.record(z.string(), z.json());
const value = z.union([z.string(), z.number()]);
const values = z.record(word, value);
/** A record can also have properties that extensions bring, each with its extension in front. */
export const valuesOfRecord = z.record(anyWord, value);

/** A user by their ID, or the plain name of anyone who isn't on the team. */
const named = <Shape extends z.ZodRawShape>(shape: Shape) =>
  z.union(
    [
      z.strictObject({ user: id, ...shape }),
      z.strictObject({ name: text.refine((name) => !ID.test(name), 'this is an ID, so write it as user'), ...shape }),
    ],
    {
      error: 'name either a user by their ID or somebody else by their name',
    },
  );
export const somebody = named({});
/** Who did something, with what else is known about it. */
export const who = named({ info: z.record(word, text).exactOptional() });

const origin = z
  .strictObject({
    name: text.exactOptional(),
    link: address.exactOptional(),
    path: path.exactOptional(),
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
    error: 'use either a path or a name, and a link only with a name',
  });

const said = {
  name: text.exactOptional(),
  note: text.exactOptional(),
  sources: z.union([z.literal('none'), z.array(origin).min(1).readonly()]).exactOptional(),
  tools: z.array(origin).min(1).readonly().exactOptional(),
  properties: values.exactOptional(),
};
export const link = z.strictObject({ link: address, ...said });
export const file = z.strictObject({ path, ...said });
/** A file as it was at that moment. */
export const kept = z.strictObject({ path, sha256: hash, ...said });
export const evidence = z.strictObject({ path, sha256: hash, against: path.exactOptional(), ...said });
