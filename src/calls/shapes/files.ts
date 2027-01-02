/** A file, or something on another website that is listed beside files. */
import { z } from 'zod';
import { address } from './address.ts';
import { anyIcon } from './icons.ts';
import { program } from './program.ts';
import { fileTypeId, mark, moment, path, propertyId, recordId, workflowId, url, words } from './ids.ts';

const fact = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['text', 'number', 'share', 'date', 'date-time', 'choice', 'bytes', 'file-type', 'user', 'link']),
  value: z.union([z.string(), z.number()]),
  icon: anyIcon.exactOptional(),
  /** Only of one that is shown as a pill. */
  color: z.string().exactOptional(),
});

/**
 * What became of a file: nothing is at its path, or something else, or it is still there and the record has others in its
 * place.
 */
export const since = z.enum(['missing', 'changed', 'replaced', 'not here']);

/** A source or a tool. */
const origin = z.object({
  name: z.string(),
  link: z.string().exactOptional(),
  file: path.exactOptional(),
  author: z.string().exactOptional(),
  version: z.string().exactOptional(),
  changed: z.boolean().exactOptional(),
  via: z.string().exactOptional(),
  note: z.string().exactOptional(),
  /** What became of it since. It has a `file` only while it can still be opened as it was. */
  state: since.exactOptional(),
  license: z
    .object({
      name: z.string(),
      link: z.string().exactOptional(),
      copy: path.exactOptional(),
      /** The saved copy isn't there. */
      missing: z.boolean().exactOptional(),
      credit: z.string().exactOptional(),
    })
    .exactOptional(),
  /** The names of the files it came along with. Left out when this file names it itself. */
  from: z.array(z.string()).exactOptional(),
  /** What nobody wrote down about it. */
  unrecorded: z.array(z.string()).exactOptional(),
});

/** Whatever shows a file small: a card, a tile or a row. */
export const cover = z.object({
  path,
  name: z.string(),
  /** None for a file of a type that nobody can show. */
  type: fileTypeId.nullable(),
  /** Where the page gets it, also from another website. Without one it can only be seen where its `link` leads. */
  url: url.exactOptional(),
  mark: mark.exactOptional(),
  /** The small picture. None until the page has drawn it. For a page it is the one that has for it, if any. */
  preview: url.nullable(),
  /**
   * Where the page leaves the small picture that it draws, which is another place once a file it needs has changed. None while
   * there is one already, and while nobody has measured the file.
   */
  previewAt: url.exactOptional(),
  bytes: z.number().exactOptional(),
  /** What its type measured. Nothing of it is there until somebody has, and then a new version is. */
  width: z.number().exactOptional(),
  height: z.number().exactOptional(),
  seconds: z.number().exactOptional(),
  /** What the file calls itself. A name like that doesn't say what it is. */
  title: z.string().exactOptional(),
  /** Whether it comes alive when you point at it. */
  moves: z.boolean().exactOptional(),
  /**
   * Where the page gets the other files it needs to be shown, by the paths written in it. None while nobody has measured it, so
   * until then it can't be shown as it is.
   */
  needs: z.record(z.string(), url).exactOptional(),
  /** Whatever else its type needs to show it, such as a waveform. */
  more: z.json().exactOptional(),
  /** Where something on another website can be seen, and the name of that. */
  link: z.string().exactOptional(),
  site: z.string().exactOptional(),
  /** The icon of a page. */
  icon: url.exactOptional(),
  /** What opens it, for a file that somebody attached with a program. */
  program: program.exactOptional(),
  /** Nobody has looked yet what that website says about it. Its picture, title and icon can still come. */
  unseen: z.boolean().exactOptional(),
  /**
   * It isn't there, is no longer what somebody saw, Git LFS hasn't downloaded it or another file it needs, or it is in a folder
   * outside of the project that this computer doesn't have.
   */
  state: z.enum(['missing', 'changed', 'not downloaded', 'not here']).exactOptional(),
});

const shown = cover.extend({
  /** Its full path on this computer. Only of what isn't in the folder of the project. */
  full: z.string().exactOptional(),
  at: moment.exactOptional(),
  /** How far the step is, as far as this file goes. */
  workflowProgress: workflowId.exactOptional(),
  /** The worst that a validation found about it. */
  outcome: z.enum(['pass', 'fail', 'open']).exactOptional(),
  /** How many open ones are about it. */
  comments: z.number().exactOptional(),
  info: z.object({
    note: z.string().exactOptional(),
    facts: z.array(fact),
    sources: z.array(origin),
    tools: z.array(origin),
    unrecorded: z.array(z.enum(['sources', 'tools'])).exactOptional(),
  }),
});

export const file = shown.extend({
  /** For a Markdown document: the files it shows, by the path written there. */
  shows: z.record(z.string(), shown).exactOptional(),
  /** The same for the files its links lead to. */
  leads: z.record(z.string(), path).exactOptional(),
  /** Those of them that are guides, by the same paths. */
  guides: z.record(z.string(), recordId).exactOptional(),
  /** How many others came along with one of a comment because it needs them, and how large they are together. */
  needed: z.object({ files: z.number(), bytes: z.number() }).exactOptional(),
});

/** A source or a tool as somebody tells it: another file of the same record, which brings what is known about it, or anything else by its name. */
const told = z
  .strictObject({
    file: path.exactOptional(),
    name: words.exactOptional(),
    link: address.exactOptional(),
    author: words.exactOptional(),
    version: words.exactOptional(),
    changed: z.boolean().exactOptional(),
    via: address.exactOptional(),
    note: words.exactOptional(),
    license: z
      .strictObject({
        name: words,
        link: address.exactOptional(),
        copy: path.exactOptional(),
        credit: words.exactOptional(),
      })
      .exactOptional(),
  })
  .refine((one) => (one.file === undefined ? one.name !== undefined : one.link === undefined), {
    error: 'provide either file or name (link can only be used with name)',
  });

/** What somebody tells about a file. */
export const fileInfo = z.strictObject({
  name: words.exactOptional(),
  note: words.exactOptional(),
  sources: z
    .union([z.literal('none'), z.array(told).min(1)], { error: 'use "none" or a list of sources' })
    .exactOptional(),
  tools: z.array(told).min(1).exactOptional(),
  properties: z.record(propertyId, z.union([words, z.number()])).exactOptional(),
});

/** A wrong value that was saved before, so nothing new has it. */
export const leftOut = z.object({
  /** The file it was said about. */
  file: z.string().exactOptional(),
  why: z.string(),
});

export type Since = z.infer<typeof since>;
export type Cover = z.infer<typeof cover>;
export type FileInfo = z.infer<typeof fileInfo>;
export type File = z.infer<typeof file>;
