/** Short names for what the rules talk about, taken from the formats of the saved files. */
import type { Formats } from './formats.ts';

type Old = Formats['area'];
/** How a tool starts is nothing for a rule. */
export type Area = Omit<Old, 'format' | 'tools'> & { readonly tools: readonly Omit<Old['tools'][number], 'script'>[] };
export type Stage = Area['stages'][number];
export type Validation = Area['validations'][number];
export type Tool = Area['tools'][number];

export type Asset = Formats['asset'];
export type Step = Asset['steps'][number];
export type Report = NonNullable<Step['report']>;
export type Review = NonNullable<Report['review']>;
export type Result = Report['results'][number];
export type Outcome = Result['outcome'];

/** A file, or a link to another website, with what is known about it. */
export type ListedFile = Exclude<Formats['files'][number], string>;

/** What an area or a project declares its tags with. */
export type TagGroup = NonNullable<Area['tag_groups']>[number];
export type Tag = Formats['tags']['tags'][number];

/** A tag group with the tags in it, or those of them that can be chosen. */
export interface GroupWithTags<T extends Tag = Tag> {
  readonly group: TagGroup;
  readonly tags: readonly T[];
}

/** An asset type with everything that an asset of it can have. */
export interface AssetType {
  readonly id: string;
  readonly name: string;
  /** The one that says all this. */
  readonly extension: { readonly id: string; readonly name: string };
  /** In the order an asset goes through them. */
  readonly stages: readonly Stage[];
  /** The IDs of the stages it can do without. */
  readonly optional: readonly string[];
  /** Every tag and tag group of its extension, also those for other types. */
  readonly tags: Area['tags'];
  readonly tag_groups: readonly TagGroup[];
  /** The tags that fit it. */
  readonly choices: readonly GroupWithTags[];
  readonly validations: readonly Validation[];
  readonly tools: readonly Tool[];
  readonly approval: Area['approval'];
  readonly file_properties: NonNullable<Area['file_properties']>;
  /** What the fields that its extension adds have to be. */
  readonly data: NonNullable<Area['data']>;
}

export type Property = Formats['properties'][number];
